# XeeStream architecture

XeeStream is available in source at `/xeestream`. Old `/clipkaro` links keep their query parameters when they redirect. The route and query-based project links are compatible with the static Next.js routing model. The page starts an analysis session using the shared upload form and lists XeeStream projects from the authenticated Projects API. The saved project opens its source, stage progress, chapters and ranked candidates. Users preview the source near a candidate, choose moments, pick a look and send the selected IDs to the render queue.

## Request and persistence

| Route | Contract |
| --- | --- |
| `GET /projects?workflow=CLIPKARO` | Owned ClipKaro projects. Omitting the parameter preserves the existing list contract. |
| `POST /projects` | Existing name and description fields, with optional `workflow` set to `CLIPKARO` or `XEECLIP`. XeeStream accepts `xeeStreamProfile` set to `QUICK` or `STANDARD`. |
| Existing source uploads and approved imports | ClipKaro expects analysis-only inputs. An automatic render request for this workflow is rejected. |
| `GET /videos/:id/clip-analysis` | For a ready ClipKaro source, returns `reviewCandidates` and the most recent request's saved candidate IDs. |
| `POST /videos/:id/clip-selection` | ClipKaro sends unique `candidateIds` with `requestedClipCount` equal to the number of IDs and the usual style settings. Each candidate must belong to the owned video and pass the shared usability gates. |

The additive migration defaults existing projects to XeeClip. `ProcessingJob.requestedCandidateIds` records what the user chose. The existing `selectedCandidateIds` records usable outputs. The queue rechecks the saved IDs against the current pool, preserves the existing render and timeline safety checks, and reports partial delivery without substituting a different moment. The canonical result card provides editing, export and History through the same assets and records as existing workflows.

ClipKaro uses the existing CREATE_CLIPS operation for the render request. It reserves one credit per ordinary account per request and settles on a usable delivered clip. With no delivered output, the existing ledger refunds the reservation when it observes the terminal state. Active identical requests reuse the same queue ID and a completed identical request can return the saved result. The two-phase analysis and review uses the existing analysis-only path.

ClipKaro starts with XeeFree selected. Pro uses the current provider configuration and requires saved account consent at the request and worker boundaries. The shared provider policy keeps Free jobs local. Source storage, ownership and streaming are unchanged. No upstream code, assets or model weights were vendored.

## Current scope

Editorial moment discovery uses the existing XeeClip intelligence pipeline. The project saves Quick or Standard review, with Standard as the default, including for earlier XeeStream projects. Quick uses the normal candidate gates. Standard with XeePro reviews up to eight ranked moments in three separate calls through the existing critic router. Each call receives transcript and neighboring source context with a jury instruction and temporary IDs. It receives no generated copy, rankings or previous verdicts. Votes use validated source quotes. A majority fail holds the moment from review and rendering. Missing or invalid verdicts are shown as unconfirmed. XeeFree uses local rules for both profiles.

Candidate review can show low confidence ASR words on demand with links into the source audio and video. Caption corrections use the canonical editor after rendering. The review does not rewrite uncertain transcript words automatically.

Deep review, joined-range candidates, diarization, automatic Hinglish repair or Romanization, gameplay-specific layouts, and live ingest remain open. The existing editor exposes its caption, audio, framing, overlay and rendering functions. See [feature matrix](XEESTREAM_FEATURE_MATRIX.md) and [progress](XEESTREAM_PROGRESS.md).
