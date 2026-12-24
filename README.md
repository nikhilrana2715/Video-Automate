# Video-Automate — Daily AI Video Studio (`@ran_n_vlogs`)

Automated daily AI video generation, Hinglish storytelling voiceover (`hi-IN-MadhurNeural`), burned-in subtitles, custom thumbnails, and multi-platform publishing at **7:30 AM IST** — even when your PC is turned off.

Repository: **https://github.com/nikhilrana2715/Video-Automate**

---

## 1. Platform Schedule & Quotas (Daily 7:30 AM IST)

| Platform | Account / ID | Daily Quota | Format & Duration | Method |
| :--- | :--- | :--- | :--- | :--- |
| **YouTube** | `@ran_n_vlogs` (`UCY2TfnwJJLNNo-UjWVogrbA`) | 3 Long + 3 Shorts | Long: `2–3 min` (`16:9`) / Shorts: `<60s` (`9:16`) | YouTube Data API v3 |
| **Kick** | `ran-n-vlogs` | 3 Videos | `~5 min` (`16:9`) | Live RTMP stream via FFmpeg (auto-saved as VOD) |
| **Facebook** | `61584250497585` | 3 Reels / Shorts | `1–1.5 min` (`9:16`) | Meta Graph API (`video_reels`) |

---

## 2. Project Architecture

- `src/trends.py` — Fetches real-time trending topics from Google Trends RSS (India & US) and deduplicates against `logs/history.json`.
- `src/metadata.py` — Generates Hinglish storytelling scripts, SEO titles, descriptions, hashtags, tags, thumbnail headlines, and scene prompts using Gemini (`gemini-2.5-flash`).
- `src/video_builder.py` — Builds copyright-free 2D stylized scene cards with Ken Burns motion, `@RAN_N_VLOGS` badge, neural voiceover + word-timed `.srt` subtitles via `edge-tts`, FFmpeg subtitle burn-in, and Pillow thumbnails.
- `src/publishers.py` — Uploads to YouTube (with thumbnail), Facebook Reels, and streams to Kick RTMP.
- `.github/workflows/daily_upload.yml` — Runs automatically every day at **7:30 AM IST** (`cron: "0 2 * * *"`) on GitHub Actions (`ubuntu-latest`) and supports manual runs from your phone.
- `mobile-app/` — Installable Progressive Web App (PWA) to trigger demo/full runs and monitor cloud status from your phone.

---

## 3. Cloud Setup (Runs When PC is OFF)

### Step A: Add GitHub Repository Secrets
Go to **https://github.com/nikhilrana2715/Video-Automate/settings/secrets/actions** and add these **Repository secrets**:

| Secret Name | Where to Get It |
| :--- | :--- |
| `GEMINI_API_KEY` | From `.env` (Google AI Studio free tier) |
| `KICK_STREAM_KEY` | From `.env` (Kick Creator Dashboard) |
| `YOUTUBE_CLIENT_SECRET_JSON` | Full JSON content of `credentials/youtube_client_secret.json` |
| `YOUTUBE_TOKEN_JSON` | Full JSON content of `credentials/youtube_token.json` (created after 1st local OAuth login) |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Meta Developers Graph API Explorer (once Meta Developer registration is completed) |
| `MUSE_API_KEY` *(optional)* | Muse Video API key (when waitlist access is granted) |

### Step B: Install the Mobile App on Your Phone (PWA)
1. Go to **https://github.com/nikhilrana2715/Video-Automate/settings/pages**
2. Under **Build and deployment**, select **Deploy from a branch** -> `main` -> `/mobile-app` (or root) and save.
3. Open the GitHub Pages URL on your phone (`https://nikhilrana2715.github.io/Video-Automate/mobile-app/`), tap **Add to Home Screen**.
4. In the app's **Cloud Connection** section, enter:
   - **GitHub Owner / Repo:** `nikhilrana2715/Video-Automate`
   - **GitHub Personal Access Token:** Your `ghp_...` token (`repo` + `workflow` scopes).
5. Tap **Run 1-Video Demo (Live)** or **Run Full Daily Batch (12 Videos)** anytime from your phone!

---

## 4. Local Commands

```powershell
# 1. Dry-run test (generates videos locally without uploading)
.venv\Scripts\python.exe -m src.main --dry-run --test-one-each

# 2. Live 1-video demo on YouTube + Kick
.venv\Scripts\python.exe -m src.main --live --test-one-each --platforms youtube,kick

# 3. Full live daily batch (all platforms)
.venv\Scripts\python.exe -m src.main --live

# 4. Register local Windows Task Scheduler (7:30 AM daily)
powershell -ExecutionPolicy Bypass -File scripts\setup_scheduler.ps1
```
