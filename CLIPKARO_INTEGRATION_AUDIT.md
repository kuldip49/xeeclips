# ClipKaro integration audit

Reviewed the working tree on `codex/clipper-workspace-v1` and [ClipKaro at 11f52cf](https://github.com/allthingsaman/ClipKaro/tree/11f52cffc6f6a2fbbf600b5180ca644ae08de3b5). The branch contains pre-existing uncommitted campaign work. This is a source audit of integration paths. It does not certify every repository line or runtime behavior.

## XeeClip

| Area | Source of truth and findings |
| --- | --- |
| Frontend | `create-clips-route.tsx`, `upload-video-form.tsx`, `creation-session.tsx`, and `clip-creation-panel.tsx` implement upload, analysis polling, render results, editor actions, and downloads. The Cloudflare build serves static pages with client-side session loading. |
| Auth and ownership | `SecurityGuard` enforces cookie sessions, origin and rate limits. `OwnershipInterceptor` and Prisma request scopes protect owned records. Public IDs never establish ownership by themselves. |
| Ingest and storage | `VideosService` and upload sessions write private MinIO objects and persist the source. Small uploads use multipart and larger ones use staged chunks. YouTube imports require existing deployment approval and user rights confirmation. |
| Analysis | `VideoProcessorService` coordinates BullMQ, FFmpeg probe/audio extraction, FastAPI transcription, semantic chunks, visual analysis, understanding and candidates. FastAPI transcribes long audio in quiet-boundary windows and restores absolute word timestamps. The shared clip duration policy caps eligible sources at two hours. |
| Editorial logic | `VideoUnderstandingService`, `ClipIntelligenceService`, `ClipCriticService`, candidate ranking, and the Free engine already cover chapters, evidence, hooks, standalone context, ending gates, and duplicate suppression. Pro uses the existing provider router and consent. Free runs local ML and deterministic rules. |
| Credits and recovery | `UsageService` reserves one credit per existing CREATE_CLIPS or QUICK_REFRAME operation for ordinary users. Job keys and transactional settlement guard duplicates. The processing queue retries by saved job ID. Active processing cancellation is not generally supported. |
| Editor and delivery | `GeneratedClip` links to revisioned `EditProject` with assets, timeline elements, commands, undo/redo, canonical render and authenticated export. The current selection path assumes a contiguous candidate envelope. |
| Campaigns and Quick Reframe | Campaigns own rules, assets, compliance and manually recorded posting. Quick Reframe owns a short-source crop flow. ClipKaro needs a direct source-to-candidate review flow alongside these existing experiences. |

Documentation checked includes PROJECT_STATE, README, architecture, accounts/credits, production setup and the campaign acceptance notes. Earlier architecture prose predates live auth and current model policy. Deployment notes describe a prior release, while the campaign notes describe local acceptance. Neither establishes current production behavior.

## ClipKaro implementation

The [upstream architecture](https://github.com/allthingsaman/ClipKaro/blob/11f52cffc6f6a2fbbf600b5180ca644ae08de3b5/docs/architecture.md) and source confirm a local CLI with an external coding assistant supplying editorial decisions. `run.py` invokes Python modules with argument arrays. `fetch.py` downloads or probes media, generates word timestamps and handles model/language selection. `parts.py` and `topics.py` produce overlapping reading packets and validate grounded answers. `critic.py` prepares separate blinded packets and merges judgments. `deep.py` composes separated ranges and `honesty.py` needs judgments in three roles. These stages exchange files and require an agent to write answers.

`cut.py` snaps ranges, removes eligible pauses, reframes and maps time into the clip. `speakers.py` combines audio and face evidence with optional diarization models. `plan.py` and `edit.py` derive captions, layout, audio mix and effects, then render via FFmpeg with an optional Remotion path. `qa.py` examines rendered media. `live.py` watches finished OBS segments and relies on an external helper and optional Twitch/PostKaro integration.

The [upstream test guide](https://github.com/allthingsaman/ClipKaro/blob/11f52cffc6f6a2fbbf600b5180ca644ae08de3b5/docs/test-list.md) lists open acceptance for English game subtitle suppression, automatic deep gameplay discovery, smooth moving crops, automatic B-roll, Windows workflow, Resolve import and live publishing. The end-to-end test supplies synthetic media and prewritten transcript/candidates. It does not exercise the whole editorial workflow.

## License and integration boundaries

The [pinned license](https://github.com/allthingsaman/ClipKaro/blob/11f52cffc6f6a2fbbf600b5180ca644ae08de3b5/LICENSE) is MIT and identifies Aman Upadhyay and the Claude Clipping Tool contributors. Retain both notices and the permission text if copying substantial source. Montserrat/Poppins carry OFL notices, YuNet has an MIT notice, SFX have separate terms, and downloaded speaker, speech and vision models need individual checks. The first increment uses XeeClip's existing dependencies, artifacts and renderer and adapts the review workflow from the source study. External media retrieval, publishing, browser credentials and downloads of new model weights need their own product and runtime review.
