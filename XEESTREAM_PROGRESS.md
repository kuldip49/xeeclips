# ClipKaro progress

The XeeClip mode is now named **XeeStream**. Its route is `/xeestream`, and legacy `/clipkaro` session URLs redirect. The upstream project and the persisted `CLIPKARO` key retain their names.

## 2026-11-27

- Completed the source discovery report, upstream comparison and implementation plan. The line-by-line review of both complete repositories is incomplete. The audit describes the integration paths reviewed.
- Added a persistent ClipKaro project workflow, owned project listing, static workspace, source analysis, chapter navigation and candidate selection. The existing render queue, canonical editor, export, History and ledger handle delivery.
- Added the additive local migration `20261127000000_clipkaro_workflow`. It has not been applied to a database as part of this work.
- Added regression coverage for rejecting malformed, unavailable and foreign candidate IDs, restoring a request's selection, queue request identity, reporting render failures without substituting candidates, refunding a failed render, and requiring consent for Pro.
- Added a Playwright fixture for desktop and mobile upload, candidate selection, reload and project list. The local run hit Chrome's loopback network restriction before reaching the page.
- Repository TypeScript checks and the shared clip regression suite passed. The clip suite exercised FFmpeg and ffprobe. The targeted selected-candidate fixture passed for successful delivery, identical replay, and refund on failure with an in-memory ledger.
- The backend build and nine targeted suites passed, covering clip selection, Free engine and provider policy, legacy editor tiers, campaigns, Quick Reframe and its modes, and the canonical editor API and rendering.
- The normal Cloudflare build failed while fetching Google Fonts and creating a directory under `.next`. A retry with mocked fonts still failed while creating a directory under `.next`.
- Full parity and live acceptance remain open. The next verification is an isolated authenticated run through upload, analysis, saved candidate selection, canonical editor, export and History, including cross-account access and separate Free/Pro cases. See the matrix and plan for outstanding editorial and media capabilities.

## Follow-up

- Added a three-pass blinded critic for up to eight Pro candidates using the existing provider router. Tests cover packet privacy, distinct requests, majority pass/fail, ungrounded output, provider unavailability, and zero Free provider calls. A live provider was not used.
- Added a candidate action that loads timed low confidence words, seeks to the relevant source audio, and points users to canonical caption corrections.
- Added the dedicated Compose definition, environment-only local image preparation, and a real media verifier. The verifier is pinned to loopback port 4259 and uses two disposable accounts. It checks source streaming and isolation, timed local ASR, selection, idempotent credits, the canonical editor and export, decoding, and History.
- Confirmed the local English advice source has video and audio and runs 24.125 s. FFmpeg extracted 16 kHz mono WAV and the local Whisper base model returned 57 timed words across three segments. This check was run directly against the media outside the web stack.
- At this 2026-11-27 checkpoint, Docker Desktop's Windows pipe was inaccessible and the migration and upload-to-export certification were pending. The follow-up below completed both on a separate rootless QA engine; Docker Desktop was left untouched.

### Run the isolated acceptance check

Use an authorized spoken MP4. The isolated backend binds to `127.0.0.1:4259` and permits the local QA origin `http://127.0.0.1:3259`. The database, object storage and network are separate by Compose project. Models are mounted read only. The backend builds from the current checkout and lockfile in a dedicated context. The PostgreSQL, Redis, MinIO and AI service base images must be available locally.

```powershell
npm --workspace packages/shared run build
npm --workspace apps/backend run build
node apps/backend/scripts/prepare-xeestream-qa.cjs
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml up -d --pull never --no-build
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml logs backend
node apps/backend/scripts/verify-xeestream-qa.cjs 'C:/path/to/authorized-source.mp4'
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml stop
```

Check the Prisma migration result in the isolated backend logs before running the verifier. A completed run writes the decoded export and report under `.cache/clipkaro-qa`. Keep the project's disposable volumes for diagnosis if a check fails.

### GitHub main reconciliation and Docker diagnosis

- Confirmed GitHub main at `3e0e4bf0dd9fe2d40d8352456eff67c8aff42eba` using a read-only remote query. Reconciled the ClipKaro changes in a temporary copy of that revision, retaining main's newer campaign, import and generation behavior. The original working tree and GitHub refs were left in place.
- The reconciled backend and frontend passed TypeScript checks. Its critic and clip-selection regressions passed. A local review patch applies cleanly to the exact downloaded main revision.
- Replayed all then-current main-plus-ClipKaro migrations in disposable in-memory PostgreSQL using [PGlite](https://pglite.dev/docs/). Seeded legacy project, video and job rows before the new migration. The migration retained the existing project's name and output selection, defaulted its workflow to XeeClip, initialized an empty requested selection, and accepted a new XeeStream project and explicit candidate choices.
- At this checkpoint, Windows showed Docker Desktop processes running and an elevated read-only connection to both Docker named pipes timed out. The follow-up below created an isolated WSL rootless engine instead of restarting shared Docker services.

### 2026-11-28

- Added selectable, saved Quick and Standard review profiles. Standard preserves the earlier three-pass behavior for XeePro. XeeFree remains local for both profiles.
- Reconciled the change into the main review copy. The backend and frontend type checks and the project-profile, critic and clip-selection tests passed. Replayed 41 migrations in disposable PostgreSQL, including the new profile migration. Legacy data and prior output selections were preserved.
- The QA AI service now accepts an explicit read-only model directory when launching from a temporary checkout. The image preparation script can emit a context without contacting Docker.

## 2026-11-28 — isolated Docker acceptance

- Created the separate `XeeStream-QA` WSL distribution and its rootless Docker engine. Docker Desktop and production services were not restarted, reconfigured, or used.
- Built the backend, CPU AI service and checksum-pinned MinIO image in that engine. PostgreSQL, Redis, MinIO and the AI service ran under the dedicated `clipkaro-isolated-qa` Compose project; the database is `clipkaro_isolated_qa`.
- Applied all 41 Prisma migrations. Both `20261127000000_clipkaro_workflow` and `20261128000000_xeestream_profiles` are recorded as successfully applied in the isolated database.
- Ran `apps/backend/scripts/verify-xeestream-qa.cjs` twice against the authorized local `advice.mp4` (24.125 seconds, H.264/AAC). The second run passed after the AI model flag fix: signup, XeeFree project creation with Standard selected, private upload, byte range, cross-account denial, local Whisper timed words, saved candidate, one credit settlement with idempotent replay, canonical editor, export/download, ownership denial and History.
- The exported MP4 is 19.88 seconds, 1080×1920, contains audio and video, decodes fully with FFmpeg, and is present at `.cache/clipkaro-qa/export.mp4`. The report is `.cache/clipkaro-qa/report.json`.
- QA revealed that `VISUAL_YOLO_ENABLED=false` was not honored by the AI model loader. Added a guard and cache-key setting in `apps/ai-service/app/visual_analysis.py`; the 9-test visual-intelligence suite passes. The live rerun reports `yoloMs=0` and no model download attempt. Face-model files are absent from the local model directory, so visual analysis correctly reports partial results and does not provide face-aware evidence in this run.
- The current workflow image and generated assets are local to the QA engine. XeePro and OpenAI are disabled. No external media, paid model, production database, production storage, or production Docker service was used by the successful run.

### Reproduce with an isolated Docker engine

Provide an authorized English MP4 and an isolated Docker engine. Set the model path before Compose so it mounts local models read-only:

```powershell
$env:XEESTREAM_QA_MODEL_DIR = (Resolve-Path 'models').Path
node apps/backend/scripts/prepare-xeestream-qa.cjs
docker build --file infra/docker/xeestream-qa-minio.Dockerfile --tag xeestream-qa-minio:2025-09-07 infra/docker
docker build --tag ai-content-platform-ai-service:latest apps/ai-service
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml up -d --pull never --no-build
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml logs backend ai-service
node apps/backend/scripts/verify-xeestream-qa.cjs 'C:/path/to/authorized-source.mp4'
docker compose --project-name clipkaro-isolated-qa --file infra/docker/xeestream-qa.yml stop
```

The backend binds only to `127.0.0.1:4259`. Keep the project name fixed so QA data stays in its own volumes and network. The generated export and report are local review artifacts, not committed media.
