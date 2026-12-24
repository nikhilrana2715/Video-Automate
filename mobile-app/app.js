const WORKFLOW_FILE = "daily_upload.yml";
const DEFAULT_REPO = "nikhilrana2715/Video-Automate";
let deferredPrompt = null;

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
  btn.classList.add("active");
  if (tabName === "runs") loadRuns();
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
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      }
    );
    if (!res.ok) throw new Error(`${res.status}`);
    setStatus(enable ? "Daily 7:30 AM automation RESUMED!" : "Daily 7:30 AM automation PAUSED.");
    loadWorkflowState();
  } catch (err) {
    setStatus(`Could not update schedule: ${err.message}`);
  }
}

function setStatus(msg) {
  document.getElementById("actionStatus").textContent = msg;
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
          inputs: {
            test_one_each: String(testOneEach),
            dry_run: String(dryRun),
          },
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${res.status}: ${errText}`);
    }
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
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
        },
      }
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
  // Next 02:00 UTC = 07:30 IST
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 2, 0, 0));
  if (now >= next) next.setUTCDate(next.getUTCDate() + 1);
  const diffMs = next - now;
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  document.getElementById("countdownPill").textContent = `Next: ${hrs}h ${mins}m`;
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
