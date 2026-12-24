const WORKFLOW_FILE = "daily_upload.yml";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

function getConfig() {
  return {
    repo: localStorage.getItem("gh_repo") || "",
    token: localStorage.getItem("gh_token") || "",
  };
}

function saveConfig() {
  const repo = document.getElementById("ghRepo").value.trim();
  const token = document.getElementById("ghToken").value.trim();
  localStorage.setItem("gh_repo", repo);
  localStorage.setItem("gh_token", token);
  setStatus("Saved! Refreshing cloud runs...");
  loadRuns();
}

function setStatus(msg) {
  document.getElementById("actionStatus").textContent = msg;
}

async function triggerRun(testOneEach, dryRun) {
  const { repo, token } = getConfig();
  if (!repo || !token) {
    setStatus("Please save your GitHub Repo and Token first.");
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
    setStatus("Triggered! Video generation & upload started in the cloud.");
    setTimeout(loadRuns, 3000);
  } catch (err) {
    setStatus(`Failed: ${err.message}`);
  }
}

async function loadRuns() {
  const { repo, token } = getConfig();
  const container = document.getElementById("runsList");
  if (!repo || !token) return;

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=5`,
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
      container.innerHTML = `<p class="hint">No runs yet.</p>`;
      return;
    }
    container.innerHTML = runs
      .map((r) => {
        const state = r.conclusion || r.status;
        return `<div class="run-item">
          <div>
            <div><strong>#${r.run_number}</strong> • ${new Date(r.created_at).toLocaleString()}</div>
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

window.addEventListener("DOMContentLoaded", () => {
  const { repo, token } = getConfig();
  document.getElementById("ghRepo").value = repo;
  document.getElementById("ghToken").value = token;
  if (repo && token) loadRuns();
});
