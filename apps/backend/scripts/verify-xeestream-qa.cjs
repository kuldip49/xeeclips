// This runner accepts only a media path. The API and Origin belong to the isolated stack.
const assert = require('node:assert/strict');
const { openAsBlob, mkdirSync, writeFileSync } = require('node:fs');
const { basename, resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');

const api = 'http://127.0.0.1:4259';
const origin = 'http://127.0.0.1:3259';
const output = resolve(__dirname, '../../../.cache/clipkaro-qa');
const pause = ms => new Promise(resolveWait => setTimeout(resolveWait, ms));

async function call(path, { cookie, headers, ...init } = {}, expected = 200) {
  const response = await fetch(api + path, {
    ...init, redirect: 'error', signal: AbortSignal.timeout(120_000),
    headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...headers }
  });
  const accepted = Array.isArray(expected) ? expected : [expected];
  if (!accepted.includes(response.status)) {
    throw new Error(`${init.method ?? 'GET'} ${path} returned ${response.status}: ${(await response.text()).slice(0, 350)}`);
  }
  return response;
}

const send = (path, cookie, body) => call(path, {
  method: 'POST', cookie, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
}, [200, 201, 202]).then(response => response.json());
const read = (path, cookie) => call(path, { cookie }).then(response => response.json());

async function waitFor(label, readValue, finished) {
  const until = Date.now() + 30 * 60_000;
  let value;
  while (Date.now() < until) {
    value = await readValue();
    if (value && finished(value)) return value;
    await pause(2500);
  }
  throw new Error(`${label} timed out. Last state: ${JSON.stringify(value).slice(0, 700)}`);
}

async function signup() {
  const response = await call('/auth/signup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `clipkaro-qa-${randomUUID()}@example.invalid`,
      password: 'DisposableClipKaroQA!2026', displayName: 'ClipKaro QA' })
  }, [200, 201]);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'Test account has a session');
  const user = await response.json();
  assert.equal(user.creditBalance, 3, 'Disposable QA signup credits');
  return { cookie, user };
}

async function upload(projectId, cookie, filename) {
  const file = await openAsBlob(filename, { type: 'video/mp4' });
  const settings = { aiMode: 'FALLBACK_ONLY', processingType: 'EDITED_CLIPS',
    aspectRatio: '9:16', targetPlatform: 'YOUTUBE_SHORTS' };
  const prefix = `/projects/${projectId}/videos`;
  if (file.size <= 20 * 1024 * 1024) {
    const body = new FormData();
    body.set('file', file, basename(filename));
    for (const [key, value] of Object.entries(settings)) body.set(key, value);
    return (await call(prefix, { method: 'POST', cookie, body }, [200, 201])).json();
  }
  const session = await send(prefix + '/upload-sessions', cookie, {
    ...settings, name: basename(filename), mimeType: file.type, size: file.size
  });
  for (let index = 0; index < session.chunks; index++) {
    const start = index * session.chunkBytes;
    await call(`/upload-sessions/${session.id}/chunks/${index}`, {
      method: 'PUT', cookie, headers: { 'Content-Type': 'application/octet-stream' },
      body: file.slice(start, start + session.chunkBytes)
    }, [200, 201]);
  }
  return send(`/upload-sessions/${session.id}/complete`, cookie, {});
}

async function main() {
  const media = process.argv[2];
  assert.ok(media && process.argv.length === 3, 'Usage: node apps/backend/scripts/verify-xeestream-qa.cjs <authorized.mp4>');
  await call('/health');
  const tier = await read('/videos/import-capabilities');
  assert.equal(tier.xeePro, false, 'QA stack has the cloud provider disabled');
  const { cookie } = await signup();
  const other = await signup();
  const project = await send('/projects', cookie, {
    name: 'XeeStream real media QA', workflow: 'CLIPKARO', xeeStreamProfile: 'STANDARD'
  });
  assert.equal(project.workflow, 'CLIPKARO');
  assert.equal(project.xeeStreamProfile, 'STANDARD');
  const video = await upload(project.id, cookie, media);
  const source = `/videos/${video.id}`;
  await call(`/projects/${project.id}`, { cookie: other.cookie }, 404);
  await call(source + '/file', { cookie: other.cookie }, 404);
  const prefix = await call(source + '/file', { cookie, headers: { Range: 'bytes=0-1023' } }, 206);
  assert.equal((await prefix.arrayBuffer()).byteLength, 1024);
  const analysis = await waitFor('source analysis', () => read(source + '/clip-analysis', cookie),
    value => ['READY', 'FAILED', 'REJECTED'].includes(value.analysisStatus));
  assert.equal(analysis.analysisStatus, 'READY');
  assert.ok(analysis.reviewCandidates.length > 0, 'Real source produced at least one usable candidate');
  const transcript = await read(source + '/transcript', cookie);
  assert.ok(transcript.segments.some(segment => segment.words?.length > 0), 'Local ASR produced timed words');
  const candidate = analysis.reviewCandidates[0];
  const request = { candidateIds: [candidate.id], requestedClipCount: 1, outputStyle: 'AI_EDITED',
    generation: { templateId: 'AUTOMATIC_1', look: 'AUTOMATIC_1' } };
  await send(source + '/clip-selection', cookie, request);
  const results = await waitFor('selected render', () => read(source + '/clip-results', cookie),
    value => value.status === 'FAILED' ||
      value.status === 'COMPLETED' && value.deliveryStatus !== 'IN_PROGRESS');
  assert.equal(results.status, 'COMPLETED', results.error);
  assert.equal(results.clips.length, 1);
  assert.deepEqual((await read(source + '/clip-analysis', cookie)).clipRequest.candidateIds, [candidate.id]);
  assert.equal((await read('/auth/session', cookie)).creditBalance, 2);
  await send(source + '/clip-selection', cookie, request);
  assert.equal((await read('/auth/session', cookie)).creditBalance, 2, 'Identical replay does not charge again');
  const clip = results.clips[0];
  const editLink = clip.editProjectId ? { editProjectId: clip.editProjectId }
    : await send(`/edit-mode/projects/from-generated-clip/${clip.id}`, cookie, {});
  const editId = editLink.editProjectId ?? editLink.projectId ?? editLink.id;
  assert.ok(editId, 'Generated clip opens in the canonical editor');
  const editor = `/edit-mode/projects/${editId}`;
  const edit = await read(editor, cookie);
  await send(editor + '/export', cookie, { revision: edit.revision });
  const exported = await waitFor('canonical export', () => read(editor + '/export/progress', cookie),
    value => ['COMPLETED', 'FAILED'].includes(value.phase));
  assert.equal(exported.phase, 'COMPLETED', exported.message);
  assert.ok(exported.assetId);
  const file = `/edit-mode/assets/${exported.assetId}/file`;
  await call(file, { cookie: other.cookie }, 404);
  const response = await call(file, { cookie });
  mkdirSync(output, { recursive: true });
  const target = resolve(output, 'export.mp4');
  writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams',
    '-show_format', '-of', 'json', target], { encoding: 'utf8' }));
  assert.ok(probe.streams.some(stream => stream.codec_type === 'audio'));
  assert.ok(probe.streams.some(stream => stream.codec_type === 'video' && stream.width === 1080 && stream.height === 1920));
  assert.ok(Number(probe.format.duration) >= 15);
  execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', target, '-f', 'null', '-']);
  assert.ok((await read('/history/clips', cookie)).some(item => item.id === clip.id));
  const report = { workflow: project.workflow, source: basename(media), candidateId: candidate.id,
    clipId: clip.id, editProjectId: editId, assetId: exported.assetId, duration: Number(probe.format.duration), file: target };
  writeFileSync(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
