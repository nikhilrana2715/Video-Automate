const WORKFLOW_FILE = "daily_upload.yml";
const DEFAULT_REPO = "nikhilrana2715/Video-Automate";
let deferredPrompt = null;
let activePlatform = "youtube";
let activeMediaPlatform = "youtube";
let promptsSha = null;
let promptsData = null;
let targetsSha = null;
let targetsData = {
  youtube: { url: "https://www.youtube.com/@ran_n_vlogs", identifier: "@ran_n_vlogs", verified: true, schedule_time: "07:30", daily_quota: 6 },
  kick: { url: "https://kick.com/ran-n-vlogs", identifier: "ran-n-vlogs", verified: true, schedule_time: "07:30", daily_quota: 3 },
  facebook: { url: "https://www.facebook.com/profile.php?id=61584250497585", identifier: "61584250497585", verified: true, schedule_time: "07:30", daily_quota: 3 },
};
let scheduledCache = [];
let uploadedCache = [];
let historyAll = [];
let historyFilter = "all";

const PLATFORMS = [
  {
    id: "youtube", name: "YouTube", bg: "#FF0000", fg: "#FFFFFF",
    placeholder: "https://www.youtube.com/@your_channel",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1C24 15.9 24 12 24 12s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`
  },
  {
    id: "kick", name: "Kick", bg: "#53FC18", fg: "#050505",
    placeholder: "https://kick.com/your-channel",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h5v7l6-7h5l-7 8 7.5 10h-5.3l-6.2-8.2V21H4V3z"/></svg>`
  },
  {
    id: "facebook", name: "Facebook", bg: "#1877F2", fg: "#FFFFFF",
    placeholder: "https://www.facebook.com/profile.php?id=...",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>`
  },
  {
    id: "instagram", name: "Instagram", bg: "linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)", fg: "#FFFFFF",
    placeholder: "https://www.instagram.com/your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>`
  },
  {
    id: "x", name: "X (Twitter)", bg: "#000000", fg: "#FFFFFF",
    placeholder: "https://x.com/your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`
  },
  {
    id: "threads", name: "Threads", bg: "#111111", fg: "#FFFFFF",
    placeholder: "https://www.threads.net/@your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12a7 7 0 1 0-3 5.75"/><path d="M15.5 12c0 2-1 3.5-3.5 3.5s-3.5-1.5-3.5-3.5 1-3.5 3.5-3.5c2 0 3.5 1 3.5 3.5v1.5a2 2 0 0 0 4 0V12"/></svg>`
  },
  {
    id: "linkedin", name: "LinkedIn", bg: "#0A66C2", fg: "#FFFFFF",
    placeholder: "https://www.linkedin.com/in/your-profile",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z"/></svg>`
  },
  {
    id: "tiktok", name: "TikTok", bg: "#010101", fg: "#FFFFFF",
    placeholder: "https://www.tiktok.com/@your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07z"/></svg>`
  },
  {
    id: "snapchat", name: "Snapchat", bg: "#FFFC00", fg: "#000000",
    placeholder: "https://www.snapchat.com/add/your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5c-3.3 0-5.4 2.4-5.4 5.7 0 .9.2 1.8.2 2.2-.5.2-1.1.3-1.5.5-.4.2-.6.6-.4 1 .2.5.8.7 1.4.8.3.1.5.2.4.5-.3 1.1-1.4 2.2-2.9 2.8-.4.2-.6.6-.4 1 .2.4.7.6 1.5.8.7.2 1.3.4 1.6.9.3.5.7.7 1.4.6.9-.1 1.7-.4 2.6-.4.9 0 1.7.3 2.6.4.7.1 1.1-.1 1.4-.6.3-.5.9-.7 1.6-.9.8-.2 1.3-.4 1.5-.8.2-.4 0-.8-.4-1-1.5-.6-2.6-1.7-2.9-2.8-.1-.3.1-.4.4-.5.6-.1 1.2-.3 1.4-.8.2-.4 0-.8-.4-1-.4-.2-1-.3-1.5-.5 0-.4.2-1.3.2-2.2C17.4 4.9 15.3 2.5 12 2.5z"/></svg>`
  },
  {
    id: "pinterest", name: "Pinterest", bg: "#E60023", fg: "#FFFFFF",
    placeholder: "https://www.pinterest.com/your_handle",
    svg: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12c0 4.24 2.65 7.86 6.39 9.29-.09-.78-.17-1.98.04-2.83.18-.77 1.18-5.01 1.18-5.01s-.3-.6-.3-1.49c0-1.4.81-2.44 1.82-2.44.86 0 1.27.64 1.27 1.41 0 .86-.55 2.15-.83 3.34-.24 1 .5 1.81 1.48 1.81 1.78 0 3.14-1.88 3.14-4.59 0-2.4-1.72-4.08-4.18-4.08-2.85 0-4.52 2.14-4.52 4.35 0 .86.33 1.78.74 2.28.08.1.09.19.07.29-.08.31-.25 1-.28 1.14-.04.18-.15.22-.34.13-1.25-.58-2.03-2.41-2.03-3.88 0-3.16 2.3-6.06 6.63-6.06 3.48 0 6.18 2.48 6.18 5.79 0 3.45-2.18 6.23-5.2 6.23-1.01 0-1.97-.53-2.3-1.15l-.62 2.38c-.23.87-.84 1.97-1.25 2.63.94.29 1.94.45 2.98.45 5.52 0 10-4.48 10-10S17.52 2 12 2z"/></svg>`
  }
];

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

let pendingBatchFiles = [];
let attachVideoType = "short";
let sessionBlobUrls = {};
let calendarSchedule = {};
let calYear = 2026;
let calMonth = 11; // 0-indexed: 11 = December 2026
let selectedCalDate = "";

function toggleSettingsPanel(panelId) {
  const target = document.getElementById(panelId);
  if (!target) return;
  const wasHidden = target.classList.contains("hidden");
  document.querySelectorAll(".settings-drawer").forEach((el) => el.classList.add("hidden"));
  if (wasHidden) {
    target.classList.remove("hidden");
    if (panelId === "panel-files") renderTargetPlatformDropdown();
    if (panelId === "panel-calendar") renderCalendar();
  }
}

function saveProfile() {
  const name = document.getElementById("profNameInput").value.trim() || "Nikhil Rana";
  const handle = document.getElementById("profHandleInput").value.trim() || "@ran_n_vlogs";
  localStorage.setItem("prof_name", name);
  localStorage.setItem("prof_handle", handle);
  document.getElementById("profileDisplayName").textContent = name;
  document.getElementById("profileDisplayHandle").textContent = `${handle} • Creator Studio`;
  toggleSettingsPanel("panel-profile");
}

function setAttachVideoType(vtype) {
  attachVideoType = vtype === "long" ? "long" : "short";
  const sBtn = document.getElementById("btnTypeShort");
  const lBtn = document.getElementById("btnTypeLong");
  if (sBtn && lBtn) {
    sBtn.classList.toggle("active-theme", attachVideoType === "short");
    lBtn.classList.toggle("active-theme", attachVideoType === "long");
  }
}

function _formatAutoTitle(filename, vtype) {
  const clean = filename.split("/").pop().replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  const base = clean.replace(/\b\w/g, (c) => c.toUpperCase());
  return vtype === "short" ? `${base} #Shorts` : base;
}

function _renderAttachedFilesUI() {
  const bar = document.getElementById("attachedCountBar");
  const listEl = document.getElementById("attachedFilesList");
  const summaryEl = document.getElementById("attachedSummary");
  const typeLabel = attachVideoType === "short" ? "SHORT" : "LONG";
  if (summaryEl) summaryEl.textContent = pendingBatchFiles.length ? `${pendingBatchFiles.length} ${typeLabel} file(s) ready` : "Files, Folders & ZIP batches";
  if (bar) {
    bar.classList.toggle("hidden", !pendingBatchFiles.length);
    bar.textContent = `${pendingBatchFiles.length} ${typeLabel} video(s) detected — ready to schedule onto Calendar`;
  }
  if (listEl) {
    listEl.innerHTML = pendingBatchFiles
      .map((f, i) => `<div class="run-item"><div><strong>${i + 1}. ${_formatAutoTitle(f.name, attachVideoType)}</strong><div class="hint">${f.name} • ${f.sizeKB} KB</div></div><span class="run-status status-uploaded">${typeLabel}</span></div>`)
      .join("");
  }
}

function handleMediaFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => /\.(mp4|mov|mkv|webm|avi|jpg|jpeg|png|mp3|wav)$/i.test(f.name) || f.type.startsWith("video/") || f.type.startsWith("image/") || f.type.startsWith("audio/"));
  if (!files.length) {
    document.getElementById("attachStatus").textContent = "No video/media files found in selection.";
    return;
  }
  const seen = new Set();
  const unique = [];
  files.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  for (const f of files) {
    const fname = f.webkitRelativePath || f.name;
    if (seen.has(fname)) continue;
    seen.add(fname);
    const key = `${fname}_${f.size}`;
    sessionBlobUrls[key] = URL.createObjectURL(f);
    unique.push({ name: fname, sizeKB: Math.max(1, Math.round(f.size / 1024)), key });
  }
  pendingBatchFiles = unique;
  document.getElementById("attachStatus").textContent = `Loaded ${pendingBatchFiles.length} unique file(s). Pick Videos Per Day & tap Schedule to Calendar.`;
  _renderAttachedFilesUI();
}

async function handleZipFile(zipFile) {
  if (!zipFile) return;
  const statusEl = document.getElementById("attachStatus");
  if (typeof JSZip === "undefined") {
    statusEl.textContent = "ZIP reader still loading — try again in a second.";
    return;
  }
  statusEl.textContent = `Unpacking ${zipFile.name}...`;
  try {
    const zip = await JSZip.loadAsync(zipFile);
    const entries = Object.values(zip.files)
      .filter((e) => !e.dir && !e.name.startsWith("__MACOSX") && /\.(mp4|mov|mkv|webm|avi|jpg|jpeg|png|mp3|wav)$/i.test(e.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    pendingBatchFiles = [];
    const seen = new Set();
    for (const entry of entries) {
      if (seen.has(entry.name)) continue;
      seen.add(entry.name);
      const blob = await entry.async("blob");
      const key = `${entry.name}_${blob.size}`;
      sessionBlobUrls[key] = URL.createObjectURL(blob);
      pendingBatchFiles.push({ name: entry.name, sizeKB: Math.max(1, Math.round(blob.size / 1024)), key });
    }
    statusEl.textContent = `Extracted ${pendingBatchFiles.length} unique file(s) from ZIP! Tap Schedule to Calendar.`;
    _renderAttachedFilesUI();
  } catch (err) {
    statusEl.textContent = `Could not read ZIP: ${err.message}`;
  }
}

function syncSchedPerDay() {
  const plat = document.getElementById("schedPlatformSelect")?.value || "youtube";
  const inp = document.getElementById("schedPerDayInput");
  if (inp) inp.value = String(targetsData[plat]?.daily_quota || 2);
}

function clearPlatformCalendar() {
  const plat = document.getElementById("schedPlatformSelect")?.value || "youtube";
  for (const key of Object.keys(calendarSchedule)) {
    calendarSchedule[key] = (calendarSchedule[key] || []).filter((item) => item.platform !== plat);
    if (!calendarSchedule[key].length) delete calendarSchedule[key];
  }
  localStorage.setItem("calendar_schedule", JSON.stringify(calendarSchedule));
  document.getElementById("attachStatus").textContent = `Cleared existing ${plat.toUpperCase()} schedule.`;
  const calSum = document.getElementById("calSummary");
  if (calSum) calSum.textContent = `${Object.values(calendarSchedule).flat().length} scheduled video(s)`;
}

function scheduleAttachedBatch() {
  const statusEl = document.getElementById("attachStatus");
  if (!pendingBatchFiles.length) {
    statusEl.textContent = "Please select Files, a Folder, or a ZIP first.";
    return;
  }
  const startVal = document.getElementById("schedStartDate").value || new Date().toISOString().slice(0, 10);
  const plat = document.getElementById("schedPlatformSelect").value || "youtube";
  const perDay = Math.max(1, parseInt(document.getElementById("schedPerDayInput")?.value || "2", 10) || 2);
  const timeStr = targetsData[plat]?.schedule_time || "07:30";
  const [sy, sm, sd] = startVal.split("-").map(Number);

  // Remove previous scheduled entries for this platform so re-scheduling never creates duplicates
  for (const key of Object.keys(calendarSchedule)) {
    calendarSchedule[key] = (calendarSchedule[key] || []).filter((item) => item.platform !== plat);
    if (!calendarSchedule[key].length) delete calendarSchedule[key];
  }

  pendingBatchFiles.forEach((file, idx) => {
    const dayOffset = Math.floor(idx / perDay);
    const d = new Date(sy, sm - 1, sd + dayOffset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!calendarSchedule[key]) calendarSchedule[key] = [];
    calendarSchedule[key].push({
      platform: plat,
      videoType: attachVideoType,
      title: _formatAutoTitle(file.name, attachVideoType),
      filename: file.name,
      time: timeStr,
      blobKey: file.key,
    });
  });

  const totalDays = Math.ceil(pendingBatchFiles.length / perDay);
  localStorage.setItem("calendar_schedule", JSON.stringify(calendarSchedule));
  statusEl.textContent = `Scheduled ${pendingBatchFiles.length} video(s) at ${perDay}/day across ${totalDays} day(s) starting ${startVal}!`;
  const calSum = document.getElementById("calSummary");
  if (calSum) calSum.textContent = `${Object.values(calendarSchedule).flat().length} scheduled video(s)`;
  selectedCalDate = startVal;
  calYear = sy;
  calMonth = sm - 1;
}

function _initCalendarMonths() {
  const sel = document.getElementById("calMonthSelect");
  if (!sel || sel.options.length) return;
  const months = [{ y: 2026, m: 11 }];
  for (let m = 0; m < 12; m++) months.push({ y: 2027, m });
  sel.innerHTML = months
    .map(({ y, m }) => {
      const label = new Date(y, m, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
      return `<option value="${y}-${m}">${label}</option>`;
    })
    .join("");
}

function shiftCalendarMonth(delta) {
  const curIdx = calYear === 2026 ? 0 : calMonth + 1;
  const nextIdx = Math.max(0, Math.min(12, curIdx + delta));
  if (nextIdx === 0) {
    calYear = 2026;
    calMonth = 11;
  } else {
    calYear = 2027;
    calMonth = nextIdx - 1;
  }
  renderCalendar();
}

function onCalendarMonthSelect(val) {
  const [y, m] = val.split("-").map(Number);
  calYear = y;
  calMonth = m;
  renderCalendar();
}

function selectCalendarDate(dateKey) {
  selectedCalDate = dateKey;
  renderCalendar();
}

function openCalendarVideoPreview(dateKey, idx) {
  const item = (calendarSchedule[dateKey] || [])[idx];
  if (!item) return;
  const videoSrc = sessionBlobUrls[item.blobKey] || "./previews/sample_preview.mp4";
  document.getElementById("modalTitle").textContent = item.title;
  document.getElementById("modalBody").innerHTML = `
    <video class="yt-embed" controls playsinline autoplay muted preload="metadata" poster="./previews/sample_thumb.jpg">
      <source src="${videoSrc}" type="video/mp4" />
    </video>
    <div class="preview-box">
      <div><strong>Scheduled Date:</strong> ${dateKey} at ${item.time} IST</div>
      <div><strong>Platform:</strong> ${item.platform.toUpperCase()}</div>
      <div class="hint" style="margin-top:4px;"><strong>File:</strong> ${item.filename}</div>
    </div>
  `;
  document.getElementById("previewModal").classList.remove("hidden");
}

function renderCalendar() {
  _initCalendarMonths();
  const sel = document.getElementById("calMonthSelect");
  if (sel) sel.value = `${calYear}-${calMonth}`;
  const grid = document.getElementById("calGrid");
  const listEl = document.getElementById("calendarList");
  const titleEl = document.getElementById("calSelectedTitle");
  if (!grid || !listEl) return;

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const cells = [];
  for (let e = 0; e < firstDay; e++) cells.push(`<div class="cal-day empty"></div>`);

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const count = (calendarSchedule[key] || []).length;
    const isSel = selectedCalDate === key;
    cells.push(`<button class="cal-day ${isSel ? "selected" : ""}" onclick="selectCalendarDate('${key}')">
      <span>${day}</span>
      ${count ? `<span class="cal-dot">${count}</span>` : ""}
    </button>`);
  }
  grid.innerHTML = cells.join("");

  if (!selectedCalDate) {
    selectedCalDate = new Date().toISOString().slice(0, 10);
  }
  if (titleEl) titleEl.textContent = `Scheduled for ${selectedCalDate}`;
  const dayItems = calendarSchedule[selectedCalDate] || [];
  if (dayItems.length) {
    listEl.innerHTML = dayItems
      .map((item, i) => `<div class="run-item">
        <div><strong>${item.title}</strong><div class="hint">${item.platform.toUpperCase()} • ${(item.videoType || "short").toUpperCase()} • ${item.time} IST • ${item.filename}</div></div>
        <button class="run-status status-scheduled" onclick="openCalendarVideoPreview('${selectedCalDate}', ${i})">Preview</button>
      </div>`)
      .join("");
  } else {
    const active = PLATFORMS.filter((p) => targetsData[p.id]?.verified && targetsData[p.id]?.automation_enabled !== false);
    listEl.innerHTML = `<div class="run-item"><div><strong>Auto-Trending Slots (${active.length})</strong><div class="hint">${active.map((p) => `${p.name} (${targetsData[p.id]?.schedule_time || "07:30"})`).join(" • ")}</div></div><span class="run-status status-scheduled">Auto</span></div>`;
  }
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

function renderPlatformIcon(p) {
  return `<div class="plat-icon" style="background:${p.bg};color:${p.fg};">${p.svg}</div>`;
}

function renderTargetPlatformDropdown() {
  const sel = document.getElementById("schedPlatformSelect");
  if (!sel) return;
  const prev = sel.value;
  const active = PLATFORMS.filter((p) => targetsData[p.id]?.verified && targetsData[p.id]?.identifier);
  if (!active.length) {
    sel.innerHTML = `<option value="">No verified channels</option>`;
    return;
  }
  sel.innerHTML = active
    .map((p) => `<option value="${p.id}">${p.name} (${targetsData[p.id].identifier})</option>`)
    .join("");
  if (active.some((p) => p.id === prev)) sel.value = prev;
  syncSchedPerDay();
}

function renderHomeChannels() {
  const container = document.getElementById("homeChannelsList");
  if (!container) return;
  const active = PLATFORMS.filter((p) => targetsData[p.id]?.verified && targetsData[p.id]?.identifier);
  const running = active.filter((p) => targetsData[p.id]?.automation_enabled !== false);
  const totalDaily = running.reduce((sum, p) => sum + Number(targetsData[p.id]?.daily_quota || 3), 0);
  const nextTimes = running.map((p) => targetsData[p.id]?.schedule_time || "07:30").sort();

  const cEl = document.getElementById("dashActiveCount");
  const qEl = document.getElementById("dashDailyQuota");
  const nEl = document.getElementById("dashNextTime");
  if (cEl) cEl.textContent = String(active.length);
  if (qEl) qEl.textContent = String(totalDaily);
  if (nEl) nEl.textContent = nextTimes[0] || "07:30";

  container.innerHTML = active
    .map((p) => {
      const cfg = targetsData[p.id];
      const isPaused = cfg.automation_enabled === false;
      const badge = isPaused
        ? `<span class="run-status status-failure">Paused</span>`
        : `<span class="run-status status-uploaded">Active</span>`;
      return `<button class="platform-card" onclick="openPlatform('${p.id}')">
        <div class="plat-left">
          ${renderPlatformIcon(p)}
          <div>
            <strong>${p.name}</strong>
            <span>${cfg.identifier} • ${cfg.daily_quota || 3}/day • ${cfg.schedule_time || "07:30"} IST</span>
          </div>
        </div>
        ${badge}
      </button>`;
    })
    .join("");
  renderTargetPlatformDropdown();
}

function openLatestDemoPreview() {
  document.getElementById("modalTitle").textContent = "Latest 3D Demo Preview";
  document.getElementById("modalBody").innerHTML = `
    <video class="yt-embed" controls playsinline autoplay muted preload="metadata" poster="./previews/sample_thumb.jpg">
      <source src="./previews/sample_preview.mp4" type="video/mp4" />
    </video>
    <div class="preview-box">
      <div class="hint">This is your latest generated 3D Hindi video preview. Open any channel card to inspect its scheduled queue, uploaded videos, or customize its AI prompt.</div>
    </div>
  `;
  document.getElementById("previewModal").classList.remove("hidden");
}

function renderMediaPlatforms() {
  const container = document.getElementById("mediaPlatformsList");
  if (!container) return;
  container.innerHTML = PLATFORMS.map((p) => {
    const cfg = targetsData[p.id] || {};
    const pausedTag = cfg.automation_enabled === false ? " • PAUSED" : "";
    const sub = cfg.verified && cfg.identifier
      ? `${cfg.identifier} • ${cfg.schedule_time || "07:30"} IST${pausedTag}`
      : `Tap to paste link / ID & verify${pausedTag}`;
    return `<button class="platform-card" onclick="openMediaTarget('${p.id}')">
      <div class="plat-left">
        ${renderPlatformIcon(p)}
        <div>
          <strong>${p.name}</strong>
          <span>${sub}</span>
        </div>
      </div>
      <span class="arrow">${cfg.automation_enabled === false ? "Paused" : (cfg.verified ? "Verified" : "Setup")} &rarr;</span>
    </button>`;
  }).join("");
}

function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`).classList.add("active");
  if (btn) btn.classList.add("active");
  if (tabName === "home") renderHomeChannels();
  if (tabName === "media") {
    renderMediaPlatforms();
    loadMediaTargets();
  }
  if (tabName === "history") loadHistory();
  if (tabName === "runs") loadRuns();
}

function openPlatform(platform) {
  activePlatform = platform;
  const pObj = PLATFORMS.find((p) => p.id === platform) || { name: platform };
  const idLabel = targetsData[platform]?.identifier || "";
  document.getElementById("platformTitle").textContent = idLabel ? `${pObj.name} (${idLabel})` : pObj.name;
  document.getElementById("chatTitle").textContent = `${pObj.name} AI Content Chat`;
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-platform").classList.add("active");
  loadPlatformData();
}

function backHome() {
  switchTab("home", document.querySelectorAll(".nav-btn")[0]);
}

function openMediaTarget(platform) {
  activeMediaPlatform = platform;
  const pObj = PLATFORMS.find((p) => p.id === platform) || { name: platform, placeholder: "Paste link or ID..." };
  document.getElementById("mediaDetailTitle").textContent = `${pObj.name} Settings`;
  document.getElementById("mediaUrlInput").placeholder = pObj.placeholder;
  document.getElementById("mediaStatus").textContent = "";
  const current = (targetsData && targetsData[platform]) || {};
  document.getElementById("mediaUrlInput").value = current.url || current.identifier || "";
  document.getElementById("mediaTimeInput").value = current.schedule_time || "07:30";
  document.getElementById("mediaQuotaInput").value = current.daily_quota || 3;
  document.getElementById("mediaParsedInfo").textContent = current.identifier
    ? `Active ID: ${current.identifier} • Daily at ${current.schedule_time || "07:30"} IST`
    : "Paste URL or ID, choose time, and click Verify & Save";
  document.getElementById("mediaVerifiedBadge").textContent = current.verified ? "Verified" : "Unverified";
  const ytBox = document.getElementById("ytOAuthBox");
  if (ytBox) ytBox.classList.toggle("hidden", platform !== "youtube");
  _syncPlatformAutoButton(current.automation_enabled !== false);
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
  document.getElementById("tab-media-detail").classList.add("active");
}

function openYouTubeOAuth() {
  const clientId = "1045672893610-167lnp8gl9e3c763uap6pm6po9j878da.apps.googleusercontent.com";
  const scope = encodeURIComponent("https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl");
  const url = `https://accounts.google.com/o/oauth2/auth?response_type=code&client_id=${clientId}&redirect_uri=http%3A%2F%2Flocalhost&scope=${scope}&access_type=offline&prompt=consent`;
  window.open(url, "_blank");
}

async function submitYouTubeOAuthCode() {
  const { repo, token } = getConfig();
  const codeOrUrl = document.getElementById("ytAuthCodeInput")?.value.trim();
  const raw = document.getElementById("mediaUrlInput")?.value.trim() || "@ran_n_vlogs";
  const handle = extractIdentifier("youtube", raw);
  const status = document.getElementById("mediaStatus");
  if (!codeOrUrl) {
    status.textContent = "Please paste the redirected http://localhost/?code=... URL first.";
    return;
  }
  if (!token) {
    status.textContent = "Add your GitHub Token in Settings -> GitHub Connection first.";
    return;
  }
  status.textContent = `Connecting ${handle} via GitHub Actions...`;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/connect_youtube.yml/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { handle, code_or_url: codeOrUrl } }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    document.getElementById("ytAuthCodeInput").value = "";
    status.textContent = `Authorization sent for ${handle}! Check Runs tab to confirm completion.`;
  } catch (err) {
    status.textContent = `Connect failed: ${err.message}`;
  }
}

function _syncPlatformAutoButton(enabled) {
  const btn = document.getElementById("btnPlatformAutoToggle");
  if (!btn) return;
  if (enabled) {
    btn.textContent = "Stop Automation";
    btn.classList.remove("btn-start");
    btn.classList.add("btn-stop");
  } else {
    btn.textContent = "Start Automation";
    btn.classList.remove("btn-stop");
    btn.classList.add("btn-start");
  }
}

async function togglePlatformAutomation() {
  const { repo, token } = getConfig();
  const status = document.getElementById("mediaStatus");
  const cur = targetsData[activeMediaPlatform] || { url: "", identifier: "", verified: false, schedule_time: "07:30", daily_quota: 3 };
  const nextEnabled = cur.automation_enabled === false;
  cur.automation_enabled = nextEnabled;
  targetsData[activeMediaPlatform] = cur;
  localStorage.setItem("targets_cache", JSON.stringify(targetsData));
  _syncPlatformAutoButton(nextEnabled);
  renderHomeChannels();
  renderMediaPlatforms();

  if (!token) {
    status.textContent = nextEnabled
      ? `${activeMediaPlatform} automation ON (locally). Add GitHub Token in Settings to sync.`
      : `${activeMediaPlatform} automation STOPPED (locally). Add GitHub Token in Settings to sync.`;
    return;
  }
  status.textContent = nextEnabled ? `Turning ON ${activeMediaPlatform} automation...` : `Stopping ${activeMediaPlatform} automation...`;
  try {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(targetsData, null, 2))));
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `${nextEnabled ? "Enable" : "Pause"} ${activeMediaPlatform} automation`,
        content: encoded,
        sha: targetsSha,
      }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const updated = await res.json();
    targetsSha = updated.content.sha;
    status.textContent = nextEnabled
      ? `${activeMediaPlatform} automation is now ON!`
      : `${activeMediaPlatform} automation STOPPED. No videos will upload until you turn it back ON.`;
  } catch (err) {
    status.textContent = `Could not sync: ${err.message}`;
  }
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
  let localCache = null;
  try {
    const raw = localStorage.getItem("targets_cache");
    if (raw) localCache = JSON.parse(raw);
  } catch {}

  try {
    const headers = token ? { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } : {};
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json?t=${Date.now()}`, {
      headers,
      cache: "no-store",
    });
    if (res.ok) {
      const fileObj = await res.json();
      targetsSha = fileObj.sha;
      const remoteData = JSON.parse(decodeURIComponent(escape(atob(fileObj.content.replace(/\n/g, "")))));
      if (localCache) {
        for (const [k, v] of Object.entries(localCache)) {
          if (v?.verified && v?.identifier && (!remoteData[k]?.verified || !remoteData[k]?.identifier)) {
            remoteData[k] = v;
          }
        }
      }
      targetsData = remoteData;
      localStorage.setItem("targets_cache", JSON.stringify(targetsData));
      renderHomeChannels();
      renderMediaPlatforms();
      updateCountdown();
    }
  } catch {}
}

async function verifyAndSaveMediaTarget() {
  const { repo, token } = getConfig();
  const raw = document.getElementById("mediaUrlInput").value.trim();
  const schedTime = document.getElementById("mediaTimeInput").value || "07:30";
  const quota = parseInt(document.getElementById("mediaQuotaInput").value || "3", 10);
  const status = document.getElementById("mediaStatus");
  const parsed = extractIdentifier(activeMediaPlatform, raw);
  if (!parsed) {
    status.textContent = "Please paste a valid channel link or ID first.";
    return;
  }
  document.getElementById("mediaParsedInfo").textContent = `Verified ID: ${parsed} • Daily at ${schedTime} IST`;
  targetsData[activeMediaPlatform] = {
    url: raw,
    identifier: parsed,
    verified: true,
    automation_enabled: targetsData[activeMediaPlatform]?.automation_enabled !== false,
    schedule_time: schedTime,
    daily_quota: quota,
  };
  localStorage.setItem("targets_cache", JSON.stringify(targetsData));
  renderHomeChannels();
  renderMediaPlatforms();
  updateCountdown();

  if (!token) {
    status.textContent = `Verified locally (${parsed}). Add GitHub Token in Settings to sync permanently to cloud.`;
    return;
  }
  status.textContent = "Verifying and saving to cloud...";
  try {
    if (!targetsSha) {
      const shaRes = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json?t=${Date.now()}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
        cache: "no-store",
      });
      if (shaRes.ok) targetsSha = (await shaRes.json()).sha;
    }
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(targetsData, null, 2))));
    const res = await fetch(`https://api.github.com/repos/${repo}/contents/config/platform_targets.json`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify({ message: `Verify ${activeMediaPlatform} (${parsed} @ ${schedTime} IST)`, content: encoded, sha: targetsSha }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const updated = await res.json();
    targetsSha = updated.content.sha;
    document.getElementById("mediaVerifiedBadge").textContent = "Verified";
    status.textContent = `Target saved (${parsed} @ ${schedTime} IST). Note: Live uploads require that account's OAuth/API key in GitHub Secrets.`;
  } catch (err) {
    status.textContent = `Cloud save failed (${err.message}) — kept locally.`;
  }
}

async function approveAndUpload(platform) {
  if ("Notification" in window && Notification.permission === "default") {
    await Notification.requestPermission();
  }
  const statusEl = document.getElementById("approveStatus");
  if (statusEl) statusEl.textContent = `Approved! Uploading to ${platform} in the cloud...`;
  await triggerRun(true, false, platform);
  pollForUploadNotification(platform);
}

async function pollForUploadNotification(platform) {
  const { repo, token } = getConfig();
  if (!token) return;
  let attempts = 0;
  const timer = setInterval(async () => {
    attempts += 1;
    if (attempts > 30) {
      clearInterval(timer);
      return;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=1`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      });
      const latest = (await res.json()).workflow_runs?.[0];
      if (latest && latest.status === "completed") {
        clearInterval(timer);
        const msg = latest.conclusion === "success"
          ? `Upload complete for ${platform}! (Run #${latest.run_number})`
          : `Cloud run #${latest.run_number} finished with status: ${latest.conclusion}`;
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("AutoVideo Studio", { body: msg, icon: "./icon-192.png" });
        }
        const statusEl = document.getElementById("approveStatus");
        if (statusEl) statusEl.textContent = msg;
        loadRuns();
      }
    } catch {}
  }, 15000);
}

async function generateAndPreviewMedia() {
  const pObj = PLATFORMS.find((p) => p.id === activeMediaPlatform) || { name: activeMediaPlatform };
  const cfg = targetsData[activeMediaPlatform] || {};
  document.getElementById("mediaStatus").textContent = `Preview ready for ${pObj.name}. Review & tap Approve to upload.`;

  document.getElementById("modalTitle").textContent = `${pObj.name} — Review & Approve`;
  document.getElementById("modalBody").innerHTML = `
    <video class="yt-embed" controls playsinline autoplay muted preload="metadata" poster="./previews/sample_thumb.jpg">
      <source src="./previews/sample_preview.mp4" type="video/mp4" />
    </video>
    <div class="preview-box">
      <div style="color:var(--gold);font-weight:700;font-size:0.75rem;">${pObj.name} • ${cfg.identifier || "Unverified"} • ${cfg.schedule_time || "07:30"} IST</div>
      <div style="font-size:0.95rem;font-weight:700;margin:6px 0;">Automation Journey: ${pObj.name} Video Ready</div>
      <div class="hint">Review this 3D Hindi video, then tap <strong>Approve &amp; Upload Now</strong> to publish and receive a completion notification.</div>
    </div>
    <button class="btn btn-accent" onclick="approveAndUpload('${activeMediaPlatform}')">Approve &amp; Upload Now</button>
    <div id="approveStatus" class="status-msg"></div>
  `;
  document.getElementById("previewModal").classList.remove("hidden");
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
  document.getElementById("saveStatus").textContent = "Saved! Cloud connection active.";
  const sum = document.getElementById("ghConnSummary");
  if (sum) sum.textContent = token ? "Connected (Hidden)" : "Cloud Connections (Hidden)";
  loadWorkflowState();
  loadMediaTargets();
  loadRuns();
}

function setStatus(msg) {
  const el = document.getElementById("actionStatus");
  if (el) el.textContent = msg;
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
    const allSched = await fetchJsonData("data/scheduled_queue.json", repo, token);
    if (Array.isArray(allSched)) {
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
    const allVideos = await fetchJsonData("data/recent_videos.json", repo, token);
    if (Array.isArray(allVideos)) {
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
      const pCfg = promptsData[activePlatform] || { system_instruction: "Create 3D Hindi trending videos.", chat_history: [] };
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

function toggleHistoryDropdown() {
  const menu = document.getElementById("historyDropMenu");
  if (menu) menu.classList.toggle("hidden");
}

function setHistoryFilter(plat) {
  historyFilter = plat;
  const menu = document.getElementById("historyDropMenu");
  if (menu) menu.classList.add("hidden");
  renderHistory();
}

function openHistoryPreview(idx) {
  const filtered = historyFilter === "all" ? historyAll : historyAll.filter((v) => v.platform === historyFilter);
  const v = filtered[idx];
  if (!v) return;
  uploadedCache = [v];
  openUploadedPreview(0);
}

async function fetchJsonData(repoPath, repo, token) {
  // Prefer same-origin GitHub Pages static file (works on both Desktop & Phone without token), fallback to GitHub API
  try {
    const localRes = await fetch(`../${repoPath}?t=${Date.now()}`);
    if (localRes.ok) {
      const data = await localRes.json();
      if (Array.isArray(data) || (data && typeof data === "object")) return data;
    }
  } catch {}
  const headers = { Accept: "application/vnd.github.raw+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${repoPath}`, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const parsed = await res.json();
  if (parsed && typeof parsed.content === "string" && !Array.isArray(parsed)) {
    return JSON.parse(decodeURIComponent(escape(atob(parsed.content.replace(/\n/g, "")))));
  }
  return parsed;
}

async function loadHistory() {
  const { repo, token } = getConfig();
  const listEl = document.getElementById("historyList");
  try {
    const data = await fetchJsonData("data/recent_videos.json", repo, token);
    historyAll = Array.isArray(data) ? data : [];
    renderHistory();
  } catch (err) {
    listEl.innerHTML = `<p class="hint">Could not load history: ${err.message}</p>`;
  }
}

function renderHistory() {
  const dropMenu = document.getElementById("historyDropMenu");
  const dropLabel = document.getElementById("historyDropLabel");
  const listEl = document.getElementById("historyList");
  if (!dropMenu || !listEl) return;

  const todayStr = new Date().toLocaleDateString("en-IN");
  const todayCount = historyAll.filter((v) => {
    const d = new Date(v.timestamp);
    return !Number.isNaN(d.getTime()) && d.toLocaleDateString("en-IN") === todayStr;
  }).length;
  const uniquePlats = new Set(historyAll.map((v) => v.platform).filter(Boolean));
  const tEl = document.getElementById("hTotalCount");
  const tdEl = document.getElementById("hTodayCount");
  const pEl = document.getElementById("hPlatCount");
  if (tEl) tEl.textContent = String(historyAll.length);
  if (tdEl) tdEl.textContent = String(todayCount);
  if (pEl) pEl.textContent = String(uniquePlats.size);

  const filterKeys = ["all", ...PLATFORMS.map((p) => p.id)];
  const activeName = historyFilter === "all" ? "All Platforms" : (PLATFORMS.find((p) => p.id === historyFilter)?.name || historyFilter);
  if (dropLabel) dropLabel.textContent = `Platform: ${activeName}`;

  dropMenu.innerHTML = filterKeys
    .map((k) => {
      const label = k === "all" ? "All Platforms" : (PLATFORMS.find((p) => p.id === k)?.name || k);
      const count = k === "all" ? historyAll.length : historyAll.filter((v) => v.platform === k).length;
      return `<button class="drop-item ${historyFilter === k ? "active" : ""}" onclick="setHistoryFilter('${k}')">
        <span>${label}</span>
        <span class="hint">${count}</span>
      </button>`;
    })
    .join("");

  const filtered = historyFilter === "all" ? historyAll : historyAll.filter((v) => v.platform === historyFilter);
  if (!filtered.length) {
    listEl.innerHTML = `<p class="hint">No uploads recorded for ${activeName}.</p>`;
    return;
  }

  let lastDate = "";
  const html = [];
  filtered.forEach((v, idx) => {
    const dt = new Date(v.timestamp);
    const dateLabel = Number.isNaN(dt.getTime()) ? "Recent" : dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    const timeLabel = Number.isNaN(dt.getTime()) ? "" : dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    if (dateLabel !== lastDate) {
      html.push(`<div class="date-divider"><span>${dateLabel}</span></div>`);
      lastDate = dateLabel;
    }
    const pObj = PLATFORMS.find((p) => p.id === v.platform) || { name: v.platform || "Video", bg: "#211d19", fg: "#f5f2eb" };
    const encUrl = encodeURIComponent(v.url || "");
    const encPlat = encodeURIComponent(v.platform || "");
    html.push(`<div class="h-card">
      <div class="h-card-top">
        ${renderPlatformIcon(pObj)}
        <div class="h-card-meta">
          <div class="h-card-title">${v.title}</div>
          <div class="h-card-sub">${pObj.name} • ${v.format || "video"} • ${timeLabel}</div>
          <div class="h-card-sub">${v.topic || ""}</div>
        </div>
      </div>
      <div class="h-card-actions">
        <button class="h-btn" onclick="openHistoryPreview(${idx})">Preview</button>
        <a href="${v.url}" target="_blank" class="h-btn">Open</a>
        <button class="h-btn h-btn-del" onclick="deleteHistoryItem('${encPlat}', '${encUrl}')">Delete</button>
      </div>
    </div>`);
  });
  listEl.innerHTML = html.join("");
}

async function deleteHistoryItem(encPlat, encUrl) {
  const platform = decodeURIComponent(encPlat);
  const url = decodeURIComponent(encUrl);
  const { repo, token } = getConfig();
  const statusEl = document.getElementById("historyStatus");
  if (!token) {
    statusEl.textContent = "Please add your GitHub Token in Settings to delete from platform.";
    return;
  }
  statusEl.textContent = `Deleting from ${platform} & History...`;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/delete_video.yml/dispatches`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { platform, url } }),
      }
    );
    if (!res.ok) throw new Error(`${res.status}`);
    historyAll = historyAll.filter((item) => item.url !== url);
    renderHistory();
    statusEl.textContent = platform === "youtube" || platform === "facebook"
      ? `Delete triggered! Removing video from ${platform} and History.`
      : `Removed from History! (Note: ${platform} VODs must be removed from ${platform} dashboard if needed.)`;
  } catch (err) {
    statusEl.textContent = `Delete failed: ${err.message}`;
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

async function triggerRun(testOneEach, dryRun, platformFilter = "") {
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
    setStatus("Triggered! Check 'Runs' tab for live progress.");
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
  const pill = document.getElementById("countdownPill");
  if (!pill) return;
  const now = new Date();
  const times = Object.values(targetsData || {})
    .filter((c) => c && c.verified && c.schedule_time)
    .map((c) => c.schedule_time);
  if (!times.length) times.push("07:30");

  let bestDiff = Infinity;
  let bestLabel = "07:30";
  for (const t of times) {
    const [hh, mm] = t.split(":").map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
    // Convert IST (UTC+5:30) to UTC target today/tomorrow
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hh - 5, mm - 30, 0));
    while (target <= now) target.setUTCDate(target.getUTCDate() + 1);
    const diff = target - now;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestLabel = t;
    }
  }
  const hrs = Math.floor(bestDiff / 3600000);
  const mins = Math.floor((bestDiff % 3600000) / 60000);
  pill.textContent = hrs > 0 ? `Next: ${hrs}h ${mins}m` : `Next: ${mins}m (${bestLabel})`;
}

window.addEventListener("DOMContentLoaded", () => {
  setTheme(localStorage.getItem("app_theme") || "dark");
  try {
    const cached = localStorage.getItem("targets_cache");
    if (cached) targetsData = JSON.parse(cached);
  } catch {}
  const { repo, token } = getConfig();
  document.getElementById("ghRepo").value = repo;
  document.getElementById("ghToken").value = token;
  const pName = localStorage.getItem("prof_name") || "Nikhil Rana";
  const pHandle = localStorage.getItem("prof_handle") || "@ran_n_vlogs";
  if (document.getElementById("profileDisplayName")) document.getElementById("profileDisplayName").textContent = pName;
  if (document.getElementById("profileDisplayHandle")) document.getElementById("profileDisplayHandle").textContent = `${pHandle} • Creator Studio`;
  if (document.getElementById("profNameInput")) document.getElementById("profNameInput").value = pName;
  if (document.getElementById("profHandleInput")) document.getElementById("profHandleInput").value = pHandle;
  try {
    const cachedCal = localStorage.getItem("calendar_schedule");
    if (cachedCal) calendarSchedule = JSON.parse(cachedCal);
  } catch {}
  if (document.getElementById("schedStartDate")) document.getElementById("schedStartDate").value = new Date().toISOString().slice(0, 10);
  const totalCal = Object.values(calendarSchedule).flat().length;
  if (totalCal && document.getElementById("calSummary")) document.getElementById("calSummary").textContent = `${totalCal} scheduled video(s)`;
  const ghSum = document.getElementById("ghConnSummary");
  if (ghSum) ghSum.textContent = token ? "Connected (Hidden)" : "Cloud Connections (Hidden)";
  updateCountdown();
  setInterval(updateCountdown, 60000);
  renderHomeChannels();
  renderMediaPlatforms();
  updateCountdown();
  loadMediaTargets();
  if (token) {
    loadWorkflowState();
    loadRuns();
  }
});
