# Project Memory — Video-Automate (`AutoVideo Studio`)

> **Standing Rule:** Update this `memory.md` file after every completed task so full project context, architecture, credentials status, and recent changes are always preserved across conversations.

---

## 1. Repository & Live URLs
- **GitHub Repository:** https://github.com/nikhilrana2715/Video-Automate (`main` branch)
- **Frontend Mobile PWA:** https://nikhilrana2715.github.io/Video-Automate/frontend/ *(legacy `/mobile-app/` redirects here automatically)*

---

## 2. Clean Folder Structure (`frontend/` & `backend/`)
- **`frontend/`** — Installable Mobile PWA (`AutoVideo Studio`, Dark Obsidian & Light Ivory themes, zero blue colors):
  - `index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`
  - `previews/sample_preview.mp4` & `previews/sample_thumb.jpg`
  - 4-Tab Navigation: `Channels` (dynamic verified accounts + Video Review + AI Chat), `Media` (10 social platforms with official SimpleIcons + custom IST time & quota + Generate -> Preview -> Approve & Upload -> Notification), `Runs`, `Settings` (Dark/Light mode + GitHub PAT).
- **`backend/`** — Python 3.12 Video Generation & Cloud Publishing Engine:
  - `backend/src/config.py` — Loads `.env` and resolves repo root (`ROOT_DIR`).
  - `backend/src/trends.py` — Platform-specific topic pools + Dec 25–31 Automation Journey series + Google Trends RSS.
  - `backend/src/metadata.py` — Gemini (`gemini-2.5-flash`) SEO titles, descriptions, hashtags, and pure Devanagari Hindi narration scripts calibrated to the 7 reference video styles.
  - `backend/src/claude_renderer.py` — Claude (`claude-sonnet-4-20250514`) code-to-video renderer that writes & executes Python/PIL/FFmpeg animation scripts (with `h264_nvenc` GPU support on Google Colab).
  - `backend/src/video_builder.py` — Tries Claude Code-to-Video first, then Hailuo (`MiniMax-Hailuo-02`) -> Muse AI -> Nano Banana (`gemini-2.5-flash-image`) / Pollinations 3D CGI + MiniMax (`speech-02-hd`) / `edge-tts` (`hi-IN-MadhurNeural`, `hi-IN-SwaraNeural`) + ambient audio + Pillow thumbnails.
- **`colab/`** — `AutoVideo_Colab_GPU.ipynb` (Google Colab T4/L4 GPU runner for Claude code-to-video rendering + YouTube/Kick live upload).
  - `backend/src/publishers.py` — YouTube Data API v3 (with `@ran_n_vlogs` channel ID guard), Kick RTMPS (`/app/`), Facebook Graph API (`video_reels`).
  - `backend/src/main.py` — Daily catch-up scheduler (`--check-schedule` using `data/last_run_dates.json`), `--dry-run`, `--live`, `--test-one-each`, `--platforms`.
  - `backend/scripts/` — `run_daily.bat` & `setup_scheduler.ps1`.
  - `backend/requirements.txt` — Python dependencies.
- **Root Shared Config & Data:**
  - `.github/workflows/daily_upload.yml` — Cloud cron (`*/15 * * * *`) with `concurrency` queue, `permissions: contents: write`, and `--autostash` manifest sync.
  - `config/platform_targets.json` — Per-platform verified IDs, custom `schedule_time` (IST), and `daily_quota`.
  - `config/platform_prompts.json` — Per-platform AI system instructions & chat history.
  - `data/recent_videos.json`, `data/scheduled_queue.json`, `data/last_run_dates.json`.

---

## 3. Reference Videos Style Guide (`1.mp4` – `7.mp4`)
All 7 reference videos (`478x850` vertical Reels/Shorts) were inspected and their core styles are encoded into `backend/src/metadata.py`:
1. **`1.mp4` (62.9s):** 2D illustrated storytelling + top yellow hook banner + latest pop-culture update (`Avengers Doomsday`) in crisp Hindi storytelling.
2. **`2.mp4` (34.6s):** 3D/stylized historical strategy animation (`1,50,000 soldiers`, dynamic camera pans, fast Hindi narration).
3. **`3.mp4` (22.2s):** 3D warm devotional/calm Pixar-style animated scene (Baby Hanuman meditating, glowing temple lighting).
4. **`4.mp4` (13.3s):** 2D comedy/cartoon dialogue animation (humorous Hindi banter).
5. **`5.mp4` (21.0s):** Motivational mindset/podcast clip (`"TUM TUMHARE HI SABSE BADE DUSHMAN HO"`, bold typography + Hindi speech).
6. **`6.mp4` (80.0s):** Illustrated historical/pop-culture deep-dive (`Game of Thrones` Valyrian Steel -> South Indian Wootz steel, cinematic 2D/3D art + Hindi narration).
7. **`7.mp4` (15.9s):** Motivational financial/life-wisdom clip (`"PAISE KAMANE KA POINT..."`, direct Hindi speech).

---

## 4. Platform & Credentials Status
- **YouTube (`@ran_n_vlogs` / `UCY2TfnwJJLNNo-UjWVogrbA`):** **Live & Verified** (`YOUTUBE_TOKEN_JSON` & `YOUTUBE_CLIENT_SECRET_JSON` saved in `credentials/` and GitHub Secrets). Live test uploads: `tA5VRZ9EwMU`, `F9jD2FtFW9I`, `GhY35nQUR6A`.
- **Kick (`ran-n-vlogs`):** **Live & Verified** (`KICK_STREAM_KEY` saved in `.env` and GitHub Secrets). Live VOD: `https://kick.com/ran-n-vlogs/videos/01a2a99e-8138-7097-8ad9-4593bad175cc`.
- **Facebook (`61584250497585`):** **Unlocked & Logged In** — Security Checkpoint passed (`Ran N`, 844 followers). Next: complete Meta Developer registration (`https://developers.facebook.com/async/registration/`) with an unshared mobile number or card to generate `FACEBOOK_PAGE_ACCESS_TOKEN`.
- **Instagram (`ran_n200457`):** **Pending** — Profile URL saved & verified in `config/platform_targets.json`; requires Meta Graph API token (`instagram_content_publish`) to upload live.
- **Muse AI (`muse.ai/access`):** **On Waiting List** — Pipeline uses Hailuo / Nano Banana / Pollinations 3D CGI until Muse access is granted.

---

## 5. Task Log
- **2026-12-29 (OAuth Published to Production):** Added `ateetnama2004@gmail.com` to Google Cloud Test Users, configured Branding (`nikhilrana2715.github.io`), and published `AutoVideo Studio` OAuth app to **In production** so any YouTube channel Gmail can authorize without `Error 403: access_denied`.
- **2026-12-29 (In-App YouTube OAuth Connect):** Added `Authorize on Google` + `Paste redirect URL` (`connect_youtube.yml` + `--exchange-code` in `backend/src/publishers.py`) directly inside `Media -> YouTube Settings` (`v25`) so any channel owner can sign in (with Google OTP/2FA) and authorize from the app.
- **2026-12-29 (Multi-Channel YouTube Token Support):** Added per-channel OAuth token resolution (`youtube_token_<handle>.json`) and `--auth @handle` CLI in `backend/src/publishers.py` so any pasted YouTube channel can be authorized and switched dynamically.
- **2026-12-29 (Dynamic YouTube Channel Guard):** Updated `backend/src/publishers.py` to compare the authorized OAuth `customUrl` against `config/platform_targets.json` dynamically (instead of hardcoding `UCY2TfnwJJLNNo-UjWVogrbA`), and clarified in UI that switching to a new channel URL also requires authorizing its OAuth/API token.
- **2026-12-29 (Reload Persistence + Instant Inline SVG Icons + Clean Header):** Fixed verified channel persistence across reloads (`cache: "no-store"` + `localStorage` merge + auto-`sha` fetch in `verifyAndSaveMediaTarget`), switched all 10 platform icons to instant inline SVGs (zero network lag), removed `Install AutoVideo App on Phone` banner, and polished card/hover UI (`v24`).
- **2026-12-29 (Dynamic Target Platform Dropdown):** Synced `File Attachment -> Target Platform` dropdown (`renderTargetPlatformDropdown`) 1:1 with verified active channels so adding/removing channels in `Media` automatically updates the `Target Platform` list (`v23`).
- **2026-12-28 (Desktop Responsive + Short/Long Selector):** Added **Short Video (Shorts/Reels) vs Long Video (16:9)** selector with auto-formatted titles in `File Attachment` and added a full **Desktop Sidebar + 2-Column Studio Layout** (`>= 900px`) while preserving the native Mobile PWA view (`v22`).
- **2026-12-28 (Calendar Batching Fix):** Fixed duplicate entries & added `Videos Per Day` (`Math.floor(idx / perDay)`) distribution with natural filename sorting, per-platform schedule replacement, and `Clear Schedule` in `frontend/` (`v21`).
- **2026-12-28 (Files/Folders/ZIP -> Full 2026-2027 Calendar):** Upgraded `Settings` in `frontend/` with custom SVG icons, **File Attachment** supporting individual files, full folders (`webkitdirectory`), and `.zip` archives (`JSZip`) with **Schedule to Calendar**, plus a full month-by-month **Dec 2026 – Dec 2027 Calendar** where clicking any date previews scheduled videos.
- **2026-12-28 (Native Settings UI):** Redesigned `Settings` tab in `frontend/` as a native iOS/Android grouped settings menu with **Profile**, **Appearance**, **File Attachment**, **Calendar**, and **GitHub Connection** (hidden by default inside `Cloud Connections` drawer).
- **2026-12-28 (Channels Dashboard):** Removed redundant `Daily Automation` card from `Channels` tab and upgraded it into a clean Creator Dashboard with KPI summary (`Channels`, `Daily Videos`, `Next IST`), `Active`/`Paused` channel badges, and `Watch Latest 3D Demo Preview`.
- **2026-12-28 (History + Delete):** Added **History** tab (`Channels`, `Media`, `History`, `Runs`, `Settings`) to `frontend/` with KPI summary bar, custom platform dropdown selector (`All Platforms`, `YouTube`, `Kick`, `Facebook`, `Instagram`, etc.), structured video cards with `Preview` / `Open` / `Delete`, and `.github/workflows/delete_video.yml` + `backend/src/deleter.py`.
- **2026-12-28 (Note):** User confirmed **\$0 / zero-cost only** (no paid \$5 Claude credits). Next focus when resuming: upgrade visual rendering to a truly cinematic, non-AI-looking 2D/3D pipeline with tight voice-to-scene sync.
- **2026-12-28:** Integrated **Claude Code-to-Video renderer** (`backend/src/claude_renderer.py`) with **free Gemini (`gemini-2.5-flash`) Code-to-Video fallback** (since Anthropic key requires \$5 minimum credit balance), GPU (`h264_nvenc`) support, and `colab/AutoVideo_Colab_GPU.ipynb`.
- **2026-12-26:** Added per-platform **Stop / Start Automation** toggle (`automation_enabled` in `config/platform_targets.json`) at top-left of every platform's `Media` detail page in `frontend/`, and updated `backend/src/main.py` (`_disabled_platforms`) so paused platforms are skipped in both scheduled and manual runs.
