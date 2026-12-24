const WORKFLOW_FILE = "daily_upload.yml";
const DEFAULT_REPO = "nikhilrana2715/Video-Automate";
let deferredPrompt = null;
let activePlatform = "youtube";
let promptsSha = null;
let promptsData = null;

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

function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`).classList.add("active");
  if (btn) btn.classList.add("active");
  if (tabName === "runs") loadRuns();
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
  const homeBtn = document.querySelectorAll(".nav-btn")[0];
  switchTab("home", homeBtn);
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
  loadRuns();
}

function setStatus(msg) {
  document.getElementById("actionStatus").textContent = msg;
}

async function loadPlatformData() {
  const { repo, token } = getConfig();
  const vidBox = document.getElementById("platformVideos");
  const promptBox = document.getElementById("currentPromptBox");
  const chatBox = document.getElementById("chatMessages");

  // 1. Load uploaded videos from GitHub raw/API
  try {
    const headers = token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json" } : {};
    const vRes = await fetch(`https://api.github.com/repos/${repo}/contents/data/recent_videos.json`, { headers });
    if (vRes.ok) {
      const allVideos = await vRes.json();
      const filtered = allVideos.filter((v) => v.platform === activePlatform);
      if (!filtered.length) {
        vidBox.innerHTML = `<p class="hint">No videos recorded for ${activePlatform} yet.</p>`;
      } else {
        vidBox.innerHTML = filtered
          .map(
            (v) => `<div class="run-item">
              <div>
                <div><strong>${v.title}</strong></div>
                <div class="hint">${v.format} • ${new Date(v.timestamp).toLocaleString()}</div>
              </div>
              <a href="${v.url}" target="_blank" class="run-status status-${v.status}">Watch</a>
            </div>`
          )
          .join("");
      }
    }
  } catch (err) {
    vidBox.innerHTML = `<p class="hint">Could not load videos: ${err.message}</p>`;
  }

  // 2. Load platform prompt & chat history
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
  } catch (err) {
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
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: `Update ${activePlatform} AI prompt from Mobile App`,
        content: encoded,
        sha: promptsSha,
      }),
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
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }
    );
    const data = await res.json();
    const active = data.state === "active";
    badge.textContent = active ? "ACTIVE (Daily)" : "PAUSED";
    badge.style.color = active ? "#34d399" : "#f87171";
  } catch {
    badge.textContent = "Unknown";
  }
}

async function setWorkflowState(enable) {
  const { repo, token } = getConfig();
  if (!token) {
    setStatus("Please add your GitHub Token in Settings first.");
    return;
  }
  const action = enable ? "enable" : "disable";
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/${action}`,
      { method: "PUT", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }
    );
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
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ref: "main",
          inputs: { test_one_each: String(testOneEach), dry_run: String(dryRun) },
        }),
      }
    );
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
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=8`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } }
    );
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
  const { repo, token } = getConfig();
  document.getElementById("ghRepo").value = repo;
  document.getElementById("ghToken").value = token;
  updateCountdown();
  setInterval(updateCountdown, 60000);
  if (token) {
    loadWorkflowState();
    loadRuns();
  }
});
