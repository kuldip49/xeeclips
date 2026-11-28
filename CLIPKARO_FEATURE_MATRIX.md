# XeeStream feature matrix

XeeStream is the in-product name for the ClipKaro-derived mode. Status refers to integration into XeeClip; shared capabilities count only after XeeStream connects to them.

The authenticated upload-to-export path passed on 2026-11-28 with a real 24.125-second English MP4, local Whisper, and XeeFree restrictions enabled. Remaining partial statuses describe unverified long-media, Pro-provider, language, and upstream editorial parity.

| Capability | Upstream evidence | XeeClip starting point | Current integration status |
| --- | --- | --- | --- |
| Source and jobs | `fetch.py`, local files and yt-dlp | Private uploads, approved import, queued jobs | Partially implemented. Authenticated local MP4 upload, ownership checks, analysis and delivery passed. Long media and approved import remain unverified |
| Long video, words, chapters | `fetch.py`, `parts.py`, `topics.py` | Windowed ASR, chunks and chapter map | Partially implemented. Timed words and chapters work; the live sample was 24.125 seconds, so long-media acceptance remains open |
| Hook, payoff, title and social caption | Picking skill and `critic.py` | Structured copy, editorial scores and gates | Partially implemented in shared stack |
| Explicit candidate review and unused ideas | `clips.json`, `more.py`, critic packets | Candidate API and ranked generation | Partially implemented. Preview, explicit saved selection and no substitution passed live acceptance. Candidate lifecycle controls are absent |
| Independent blinded editorial review | Three critic packets in Standard/Deep | Existing critic and deterministic gates | Partially implemented. Quick and Standard profiles are selectable; Standard Pro has three source-grounded votes across up to eight candidates with fixture coverage. Live Pro acceptance and Deep remain open |
| Deep narrative joins | `deep.py`, `honesty.py`, source range lists | Timeline supports segments, candidate delivery assumes one range | Not implemented |
| Speaker-aware crop and split | `speakers.py`, `director.py`, `reframe.py` | Visual tracking and editor framing. Transcription emits null speaker IDs | Partially implemented |
| English word captions and corrections | `edit.py`, `fixword.py` | Canonical caption styles, timing and editing | Partially implemented in shared stack |
| Hindi/Hinglish and low-confidence word review | `romanize.py`, `rehear.py`, `wordcheck.py` | Native ASR pathway. Real Hindi/Hinglish acceptance pending | Partially implemented. Timed low confidence word review and canonical manual corrections. Automatic rereading and Romanization remain open |
| Pauses, loudness, sound cues | `cut.py`, `sound.py`, `edit.py` | Timeline cleanup and audio mixing. Action-aware upstream parity pending | Partially implemented |
| Branding, styles, zoom and overlays | `plan.py`, `brandkit.py` | Canonical styles and editor assets | Partially implemented in shared stack |
| Gameplay/webcam framing, event cues | `facecam.py`, `subtitles.py`, `gameover.py` | General visual analysis and crop | Not implemented as an editorial workflow |
| Moving subject, reactions and B-roll | `follow.py`, `reactions.py`, `broll.py` | General camera motion and user assets | Partially implemented. External media policy unresolved |
| Edit, render, export, history | `studio.py`, `edit.py`, `qa.py` | Canonical timeline, renderer and History | Live XeeFree flow passed: one selected clip exported as a decoded 19.88-second 1080×1920 MP4 with audio, and appeared in History. Broader media and upstream parity remain partial |
| Resolve and cross-source compilation | `resolve.py`, `compile.py`. Limited upstream acceptance | Canonical MP4 export and source assets | Not implemented |
| OBS segments and live clipping | `live.py`, local filesystem and companion agent | No hosted segment ingestion | Blocked on live ingest design |
| PostKaro publishing, analytics and learning | `post.py`, `learn.py`, separate service | Campaigns capture manual post/metrics | Not applicable to core clipping. External integration requires separate authorization |
