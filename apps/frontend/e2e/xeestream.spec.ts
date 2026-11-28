import { expect, test } from '@playwright/test';

const API_PORT = 4529;
const candidateId = '00000000-0000-4000-8000-000000000001';

for (const width of [1440, 390]) {
  test(`XeeStream source review and saved selection at ${width}px`, async ({ page, baseURL }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 850 });
    const project = { id: 'project', name: 'Conversation', workflow: 'CLIPKARO', xeeStreamProfile: 'QUICK', videos: [] as object[] };
    const video = { id: 'video', originalName: 'Conversation.mp4', processingJobs: [{ status: 'COMPLETED' }] };
    let created: unknown;
    let uploaded = '';
    let submitted: { candidateIds: string[]; requestedClipCount: number; outputStyle: string } | undefined;
    await page.route(url => Number(url.port) === API_PORT, async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const headers = {
        'access-control-allow-origin': new URL(baseURL!).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
        'access-control-allow-methods': 'GET, POST, OPTIONS'
      };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      let json: unknown;
      if (path === '/auth/session') json = { id: 'owner', role: 'USER', creditBalance: 3 };
      else if (path === '/videos/import-capabilities') json = { youtubeEnabled: false, xeeFree: true, xeePro: true };
      else if (path === '/projects' && request.method() === 'POST') {
        created = request.postDataJSON();
        json = project;
      } else if (path === '/projects') json = created ? [project] : [];
      else if (path === '/projects/project/videos') {
        uploaded = request.postData() ?? '';
        project.videos = [video];
        json = video;
      } else if (path === '/projects/project') json = project;
      else if (path === '/videos') json = project.videos;
      else if (path === '/videos/import-jobs' || path === '/edit-mode/saved-styles') json = [];
      else if (path.endsWith('/understanding')) json = { chapters: [{ startTime: 20, title: 'The turning point' }] };
      else if (path.endsWith('/transcript')) json = { segments: [{ start: 22, end: 42,
        words: [{ start: 23, end: 24, text: 'uncertain word', confidence: 0.42 }] }] };
      else if (path.endsWith('/clip-selection')) {
        submitted = request.postDataJSON();
        json = {};
      } else if (path.endsWith('/clip-analysis')) json = {
        analysisStatus: 'READY', maxClipCount: 8, defaultClipCount: 1, candidateAvailability: 'AVAILABLE',
        reviewCandidates: [{ id: candidateId, startTime: 22, endTime: 51, title: 'A complete story', transcriptText: 'One complete thought.' }],
        clipRequest: submitted ? { status: 'COMPLETED', ...submitted, returnedClipCount: 1 } : null
      };
      else if (path.endsWith('/clip-results')) json = { clips: [], outputStyle: submitted?.outputStyle };
      else return route.fulfill({ headers, status: 404, json: { message: 'No fixture for this request' } });
      return route.fulfill({ headers, json });
    });

    await page.goto('/xeestream');
    await page.getByRole('radio', { name: 'Quick', exact: true }).check();
    await page.getByLabel('Video file').setInputFiles({
      name: 'Conversation.mp4', mimeType: 'video/mp4', buffer: Buffer.from('transport fixture')
    });
    await page.getByRole('button', { name: 'Analyze video', exact: true }).click();
    await expect(page).toHaveURL(/\/xeestream\?session=project/);
    expect(created).toEqual({ name: 'Conversation', workflow: 'CLIPKARO', xeeStreamProfile: 'QUICK' });
    await expect(page.getByText('Quick review', { exact: true })).toBeVisible();
    expect(uploaded).toContain('FALLBACK_ONLY');
    expect(uploaded).not.toContain('generationRequest');
    await expect(page.getByRole('heading', { name: 'Review candidates' })).toBeVisible();
    await page.getByText('Source chapters', { exact: true }).click();
    await expect(page.getByRole('button', { name: /The turning point/ })).toBeVisible();
    await page.getByRole('button', { name: 'Check caption words' }).click();
    await expect(page.getByRole('button', { name: /uncertain word/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Render selected clips (0)' })).toBeDisabled();
    await page.getByRole('checkbox', { name: 'A complete story' }).check();
    await page.getByRole('button', { name: 'Render selected clips (1)' }).click();
    await expect.poll(() => submitted?.candidateIds).toEqual([candidateId]);
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'A complete story' })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('/clipkaro?session=project');
    await expect(page).toHaveURL(/\/xeestream\?session=project/);
    await expect(page.getByRole('checkbox', { name: 'A complete story' })).toBeChecked();
    await page.getByRole('link', { name: 'XeeStream projects' }).click();
    await expect(page.getByRole('link', { name: 'Conversation' })).toBeVisible();
  });
}
