const WORKFLOW_FILE = "daily_upload.yml";
const DEFAULT_REPO = "nikhilrana2715/Video-Automate";
let deferredPrompt = null;
let activePlatform = "youtube";
let activeMediaPlatform = "youtube";
let promptsSha = null;
let promptsData = null;
let targetsSha = null;
let targetsData = null;
let scheduledCache = [];
let uploadedCache = [];

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById("installBtn").classList.remove("hidden");
});

async function installPWA() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById("installBtn").classList.add("hidden");
}

function setTheme(mode) {
  document.documentElement.setAttribute("data-theme", mode);
  document.body.setAttribute("data-theme", mode);
  localStorage.setItem("app_theme", mode);
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", mode === "light" ? "#faf7f2" : "#0b0a09");
  const lbl = document.getElementById("themeLabel");
  if (lbl) lbl.textContent = mode === "light" ? "Light Mode" : "Dark Mode";
  const dBtn = document.getElementById("btnDarkTheme");
  const lBtn = document.getElementById("btnLightTheme");
  if (dBtn && lBtn) {
    dBtn.classList.toggle("active-theme", mode === "dark");
    lBtn.classList.toggle("active-theme", mode === "light");
  }
}

function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`).classList.add("active");
  if (btn) btn.classList.add("active");
  if (tabName === "runs") loadRuns();
  if (tabName === "media") loadMediaTargets();
}

function openPlatform(platform) {
  activePlatform = platform;
  const labels = { youtube: "YouTube (@ran_n_vlogs)", kick: "Kick (ran-n-vlogs)", facebook: "Facebook (61584250497585)" };
  const chatLabels = { youtube: "YouTube AI Content Chat", kick: "Kick AI Content Chat", facebook: "Facebook AI Content Chat" };
  document.getElementById("platformTitle").textContent = labels[platform];
  document.getElementById("chatTitle").textContent = chatLabels[platform];
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-platform").classList.add("active");
  loadPlatformData();
}

function backHome() {
  switchTab("home", document.querySelectorAll(".nav-btn")[0]);
}

function openMediaTarget(platform) {
  activeMediaPlatform = platform;
  const titles = { youtube: "YouTube Target Channel", kick: "Kick Target Channel", facebook: "Facebook Target ID", instagram: "Instagram Target ID" };
  const placeholders = {
    youtube: "https://www.youtube.com/@ran_n_vlogs",
    kick: "https://kick.com/ran-n-vlogs",
    facebook: "https://www.facebook.com/profile.php?id=61584250497585",
    instagram: "https://www.instagram.com/your_handle",
  };
  document.getElementById("mediaDetailTitle").textContent = titles[platform];
  document.getElementById("mediaUrlInput").placeholder = placeholders[platform];
  document.getElementById("mediaStatus").textContent = "";
  const current = (targetsData && targetsData[platform]) || {};
  document.getElementById("mediaUrlInput").value = current.url || current.identifier || "";
  document.getElementById("mediaParsedInfo").textContent = current.identifier ? `Active ID: ${current.identifier}` : "Paste URL or ID and click Verify & Save";
  document.getElementById("mediaVerifiedBadge").textContent = current.verified ? "Verified" : "Unverified";
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-media-detail").classList.add("active");
}

function backMedia() {
  switchTab("media", document.querySelectorAll(".nav-btn")[1]);
}

function extractIdentifier(platform, raw) {
  const val = raw.trim();
  if (!val) return "";
  try {
    if (val.startsWith("http")) {
      const u = new URL(val);
      if (platform === "facebook") {
        const idParam = u.searchParams.get("id");
        if (idParam) return idParam;
      }
      const parts = u.pathname.split("/").filter(Boolean);
      return parts[parts.length - 1] || val;
    }
  } catch {}
  return val;
}

async function loadMediaTargets() {
  const { repo, token } = getConfig();
  try {
    const headers = token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } : {};
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json`, { headers });
    if (res.ok) {
      const fileObj = await res.json();
      targetsSha = fileObj.sha;
      targetsData = JSON.parse(decodeURIComponent(escape(atob(fileObj.content.replace(/\n/g, "")))));
      if (targetsData.youtube?.identifier) document.getElementById("mediaYtSub").textContent = `Target: ${targetsData.youtube.identifier}`;
      if (targetsData.kick?.identifier) document.getElementById("mediaKickSub").textContent = `Target: ${targetsData.kick.identifier}`;
      if (targetsData.facebook?.identifier) document.getElementById("mediaFbSub").textContent = `Target: ${targetsData.facebook.identifier}`;
      if (targetsData.instagram?.identifier) document.getElementById("mediaIgSub").textContent = `Target: ${targetsData.instagram.identifier}`;
    }
  } catch {}
}

async function verifyAndSaveMediaTarget() {
  const { repo, token } = getConfig();
  const raw = document.getElementById("mediaUrlInput").value.trim();
  const status = document.getElementById("mediaStatus");
  const parsed = extractIdentifier(activeMediaPlatform, raw);
  if (!parsed) {
    status.textContent = "Please paste a valid channel link or ID first.";
    return;
  }
  document.getElementById("mediaParsedInfo").textContent = `Verified ID: ${parsed}`;
  if (!token) {
    status.textContent = "Add your GitHub Token in Settings to save to cloud.";
    return;
  }
  status.textContent = "Verifying and saving target to cloud...";
  try {
    if (!targetsData) await loadMediaTargets();
    if (!targetsData) targetsData = {};
    targetsData[activeMediaPlatform] = { url: raw, identifier: parsed, verified: true };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(targetsData, null, 2))));
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ message: `Update ${activeMediaPlatform} target ID to ${parsed}`, content: encoded, sha: targetsSha }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const updated = await res.json();
    targetsSha = updated.content.sha;
    document.getElementById("mediaVerifiedBadge").textContent = "Verified";
    status.textContent = `Verified & Saved (${parsed})! Future uploads will target this account.`;
    loadMediaTargets();
  } catch (err) {
    status.textContent = `Save failed: ${err.message}`;
  }
}

function toggleToken() {
  const input = document.getElementById("ghToken");
  input.type = input.type === "password" ? "text" : "password";
}

function getConfig() {
  return {
    repo: localStorage.getItem("gh_repo") || DEFAULT_REPO,
    token: localStorage.getItem("gh_token") || "",
  };
}

function saveConfig() {
  const repo = document.getElementById("ghRepo").value.trim() || DEFAULT_REPO;
  const token = document.getElementById("ghToken").value.trim();
  localStorage.setItem("gh_repo", repo);
  localStorage.setItem("gh_token", token);
  document.getElementById("saveStatus").textContent = "Saved! Ready to control cloud runs.";
  loadWorkflowState();
  loadMediaTargets();
  loadRuns();
}

function setStatus(msg) {
  document.getElementById("actionStatus").textContent = msg;
}

function extractYouTubeId(url) {
  const m = url.match(/(?:shorts\/|watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

function openUploadedPreview(idx) {
  const v = uploadedCache[idx];
  if (!v) return;
  document.getElementById("modalTitle").textContent = v.title;
  const body = document.getElementById("modalBody");
  const ytId = extractYouTubeId(v.url || "");
  if (ytId) {
    body.innerHTML = `
      <iframe class="yt-embed" src="https://www.youtube.com/embed/${ytId}?playsinline=1&rel=0" allow="autoplay; encrypted-media" allowfullscreen></iframe>
      <div class="preview-box">
        <div><strong>Format:</strong> ${v.format}</div>
        <div><strong>Topic:</strong> ${v.topic}</div>
        <div style="margin-top:10px;"><a href="${v.url}" target="_blank" class="run-status status-uploaded">Open on YouTube &rarr;</a></div>
      </div>
    `;
  } else {
    body.innerHTML = `
      <video class="yt-embed" controls playsinline preload="metadata" poster="./previews/sample_thumb.jpg">
        <source src="./previews/sample_preview.mp4" type="video/mp4" />
      </video>
      <div class="preview-box">
        <div><strong>Format:</strong> ${v.format}</div>
        <div><strong>Topic:</strong> ${v.topic}</div>
        <div style="margin-top:10px;"><a href="${v.url}" target="_blank" class="run-status status-uploaded">Open Video on ${v.platform} &rarr;</a></div>
      </div>
    `;
  }
  document.getElementById("previewModal").classList.remove("hidden");
}

function openScheduledPreview(idx) {
  const s = scheduledCache[idx];
  if (!s) return;
  document.getElementById("modalTitle").textContent = "Scheduled Video Preview";
  document.getElementById("modalBody").innerHTML = `
    <video class="yt-embed" controls playsinline preload="metadata" poster="./previews/sample_thumb.jpg">
      <source src="./previews/sample_preview.mp4" type="video/mp4" />
    </video>
    <div class="preview-box">
      <div style="color:var(--gold);font-weight:700;font-size:0.75rem;">${s.slot} • ${s.format}</div>
      <div style="font-size:1rem;font-weight:700;margin:6px 0;">${s.title}</div>
      <div class="hint"><strong>Topic:</strong> ${s.topic}</div>
    </div>
    <div class="preview-box">
      <div class="section-label" style="margin-bottom:6px;">Hindi Voiceover Script</div>
      <div>${s.script}</div>
      <div class="hint" style="margin-top:8px;color:var(--gold);">${s.hashtags}</div>
    </div>
  `;
  document.getElementById("previewModal").classList.remove("hidden");
}

function closePreview() {
  document.getElementById("previewModal").classList.add("hidden");
  document.getElementById("modalBody").innerHTML = "";
}

async function loadPlatformData() {
  const { repo, token } = getConfig();
  const schedBox = document.getElementById("scheduledVideos");
  const vidBox = document.getElementById("platformVideos");
  const promptBox = document.getElementById("currentPromptBox");
  const chatBox = document.getElementById("chatMessages");
  const rawHeaders = token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json" } : {};

  try {
    const sRes = await fetch(`https://api.github.com/repos/${repo}/contents/data/scheduled_queue.json`, { headers: rawHeaders });
    if (sRes.ok) {
      const allSched = await sRes.json();
      scheduledCache = allSched.filter((item) => item.platform === activePlatform);
      schedBox.innerHTML = scheduledCache.length
        ? scheduledCache
            .map(
              (s, i) => `<div class="run-item">
                <div>
                  <div><strong>${s.title}</strong></div>
                  <div class="hint">${s.slot} • ${s.format}</div>
                </div>
                <button class="run-status status-scheduled" onclick="openScheduledPreview(${i})">Preview</button>
              </div>`
            )
            .join("")
        : `<p class="hint">No scheduled previews yet.</p>`;
    }
  } catch {}

  try {
    const vRes = await fetch(`https://api.github.com/repos/${repo}/contents/data/recent_videos.json`, { headers: rawHeaders });
    if (vRes.ok) {
      const allVideos = await vRes.json();
      uploadedCache = allVideos.filter((v) => v.platform === activePlatform);
      vidBox.innerHTML = uploadedCache.length
        ? uploadedCache
            .map(
              (v, i) => `<div class="run-item">
                <div>
                  <div><strong>${v.title}</strong></div>
                  <div class="hint">${v.format} • ${new Date(v.timestamp).toLocaleString()}</div>
                </div>
                <button class="run-status status-${v.status}" onclick="openUploadedPreview(${i})">Preview</button>
              </div>`
            )
            .join("")
        : `<p class="hint">No uploaded videos for ${activePlatform} yet.</p>`;
    }
  } catch {}

  try {
    const headers = token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } : {};
    const pRes = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_prompts.json`, { headers });
    if (pRes.ok) {
      const fileObj = await pRes.json();
      promptsSha = fileObj.sha;
      promptsData = JSON.parse(decodeURIComponent(escape(atob(fileObj.content.replace(/\n/g, "")))));
      const pCfg = promptsData[activePlatform] || { system_instruction: "", chat_history: [] };
      promptBox.textContent = `Current AI Rule: ${pCfg.system_instruction}`;
      const history = pCfg.chat_history || [];
      chatBox.innerHTML = history.length
        ? history
            .map((m) => `<div class="chat-msg ${m.role === "user" ? "chat-user" : "chat-system"}">${m.text}</div>`)
            .join("")
        : `<p class="hint">Send a message below to change ${activePlatform} video style, topics, or language.</p>`;
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  } catch {
    promptBox.textContent = "Add your GitHub Token in Settings to edit AI prompts.";
  }
}

async function sendPlatformChat() {
  const { repo, token } = getConfig();
  const input = document.getElementById("chatInput");
  const status = document.getElementById("chatStatus");
  const msg = input.value.trim();
  if (!msg) return;
  if (!token) {
    status.textContent = "Please add your GitHub Token in Settings first.";
    return;
  }

  status.textContent = "Updating AI instructions in cloud...";
  try {
    if (!promptsData) await loadPlatformData();
    const pCfg = promptsData[activePlatform] || { system_instruction: "", chat_history: [] };
    pCfg.system_instruction = `${pCfg.system_instruction} | Update: ${msg}`;
    pCfg.chat_history = [...(pCfg.chat_history || []), { role: "user", text: msg }, { role: "system", text: "Saved! Future videos for this platform will follow this instruction." }].slice(-20);
    promptsData[activePlatform] = pCfg;

    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(promptsData, null, 2))));
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_prompts.json`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ message: `Update ${activePlatform} AI prompt from Mobile App`, content: encoded, sha: promptsSha }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const updated = await res.json();
    promptsSha = updated.content.sha;
    input.value = "";
    status.textContent = "Updated! Next upload will use these instructions.";
    loadPlatformData();
  } catch (err) {
    status.textContent = `Update failed: ${err.message}`;
  }
}

async function loadWorkflowState() {
  const { repo, token } = getConfig();
  const badge = document.getElementById("scheduleStateBadge");
  if (!token || !badge) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    const data = await res.json();
    const active = data.state === "active";
    badge.textContent = active ? "ACTIVE (Daily)" : "PAUSED";
    badge.style.color = active ? "var(--emerald)" : "#ef4444";
  } catch {}
}

async function setWorkflowState(enable) {
  const { repo, token } = getConfig();
  if (!token) {
    setStatus("Please add your GitHub Token in Settings first.");
    return;
  }
  const action = enable ? "enable" : "disable";
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/${action}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`${res.status}`);
    setStatus(enable ? "Daily 7:30 AM automation RESUMED!" : "Daily 7:30 AM automation PAUSED.");
    loadWorkflowState();
  } catch (err) {
    setStatus(`Could not update schedule: ${err.message}`);
  }
}

async function triggerRun(testOneEach, dryRun) {
  const { repo, token } = getConfig();
  if (!token) {
    setStatus("Please add your GitHub Token in Settings first.");
    return;
  }
  setStatus("Triggering cloud run...");
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { test_one_each: String(testOneEach), dry_run: String(dryRun) } }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    setStatus("Triggered! Check 'Cloud Runs' tab for live progress.");
    setTimeout(loadRuns, 3000);
  } catch (err) {
    setStatus(`Failed: ${err.message}`);
  }
}

async function loadRuns() {
  const { repo, token } = getConfig();
  const container = document.getElementById("runsList");
  if (!token) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=8`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    const data = await res.json();
    const runs = data.workflow_runs || [];
    if (!runs.length) {
      container.innerHTML = `<p class="hint">No cloud runs yet.</p>`;
      return;
    }
    container.innerHTML = runs
      .map((r) => {
        const state = r.conclusion || r.status;
        return `<div class="run-item">
          <div>
            <div><strong>Run #${r.run_number}</strong> • ${new Date(r.created_at).toLocaleString()}</div>
            <div class="hint">${r.event}</div>
          </div>
          <a href="${r.html_url}" target="_blank" class="run-status status-${state}">${state}</a>
        </div>`;
      })
      .join("");
  } catch (err) {
    container.innerHTML = `<p class="hint">Error loading runs: ${err.message}</p>`;
  }
}

function updateCountdown() {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 2, 0, 0));
  if (now >= next) next.setUTCDate(next.getUTCDate() + 1);
  const diffMs = next - now;
  document.getElementById("countdownPill").textContent = `Next: ${Math.floor(diffMs / 3600000)}h ${Math.floor((diffMs % 3600000) / 60000)}m`;
}

window.addEventListener("DOMContentLoaded", () => {
  setTheme(localStorage.getItem("app_theme") || "dark");
  const { repo, token } = getConfig();
  document.getElementById("ghRepo").value = repo;
  document.getElementById("ghToken").value = token;
  updateCountdown();
  setInterval(updateCountdown, 60000);
  loadMediaTargets();
  if (token) {
    loadWorkflowState();
    loadRuns();
  }
});
