const assert = require('node:assert/strict');
const { reviewClipKaroCandidates } = require('../dist/modules/processing/xeestream-critic');
const { ProjectsService } = require('../dist/modules/projects/projects.service');
const { assertClipKaroProjectPolicy } = require('../dist/modules/processing/xeestream-policy');

const candidates = [
  { rangeKey: 'pass', transcriptText: 'The team completed the work ahead of schedule.', title: 'PRIVATE_TITLE' },
  { rangeKey: 'hold', transcriptText: 'You know why I did that.', nextTranscriptContext: 'The reason comes much later.' },
  { rangeKey: 'unsure', transcriptText: 'This may work under one assumption.' },
  { rangeKey: 'rejected', reject: true, transcriptText: 'Already rejected by the boundary checks.' }
];

async function main() {
  const projects = new ProjectsService({ project: { create: async ({ data }) => ({ ...data, videos: [] }) } });
  assert.equal((await projects.create({ name: 'Studio', workflow: 'CLIPKARO' })).xeeStreamProfile, 'STANDARD');
  assert.equal((await projects.create({ name: 'Studio', workflow: 'CLIPKARO', xeeStreamProfile: 'QUICK' })).xeeStreamProfile, 'QUICK');
  assert.equal((await projects.create({ name: 'Ordinary project' })).xeeStreamProfile, undefined);
  await assert.rejects(projects.create({ name: 'Invalid profile', workflow: 'CLIPKARO', xeeStreamProfile: 'DEEP' }), /Choose Quick or Standard/);
  await assert.rejects(projects.create({ name: 'Wrong workflow', xeeStreamProfile: 'QUICK' }), /Choose Quick or Standard/);
  let profileReads = 0;
  const prisma = { project: { findUnique: async () => {
    profileReads++;
    return { workflow: 'CLIPKARO', xeeStreamProfile: 'QUICK', user: { aiProcessingConsentAt: new Date() } };
  } } };
  assert.equal(await assertClipKaroProjectPolicy(prisma, 'project', 'FALLBACK_ONLY'), null);
  assert.equal(profileReads, 0);
  assert.equal((await assertClipKaroProjectPolicy(prisma, 'project', 'ONLINE')).xeeStreamProfile, 'QUICK');
  const requests = [];
  const router = {
    async generate({ request }) {
      requests.push(request);
      assert.equal(request.schemaName, 'clipkaro_moment_review');
      assert.ok(!request.userPrompt.includes('PRIVATE_TITLE'), 'Reviewer cannot see the editor’s proposed title');
      return { data: { votes: [
        { id: 'moment-1', verdict: 'PASS', quote: 'completed the work ahead of schedule' },
        { id: 'moment-2', verdict: 'FAIL', quote: 'The reason comes much later' },
        { id: 'moment-3', verdict: 'PASS', quote: 'invented proof' },
        { id: 'unexpected', verdict: 'PASS', quote: 'unsupported' }
      ] } };
    }
  };
  const local = await reviewClipKaroCandidates(router, candidates, 'FALLBACK_ONLY');
  assert.equal(requests.length, 0);
  assert.equal(local.get('pass').status, 'LOCAL');
  const pro = await reviewClipKaroCandidates(router, candidates, 'ONLINE');
  assert.equal(requests.length, 3);
  assert.equal(new Set(requests.map(request => request.cacheKey)).size, 3);
  assert.equal(pro.get('pass').status, 'PASSED');
  assert.equal(pro.get('hold').status, 'HELD');
  assert.equal(pro.get('unsure').status, 'UNREVIEWED');
  assert.equal(pro.has('rejected'), false);
  const unavailable = await reviewClipKaroCandidates({ generate: async () => { throw new Error('unavailable'); } },
    candidates, 'ONLINE');
  assert.equal(unavailable.get('pass').status, 'UNREVIEWED');
  console.log('ClipKaro critic: blind packets, independent passes, grounded votes, and zero Free provider calls passed.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
