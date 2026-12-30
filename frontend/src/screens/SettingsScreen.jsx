import { useState, useMemo } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Download,
  LogOut,
  CheckCircle2,
  Loader2,
  Server,
  Moon,
  Sun,
  Github,
  FolderUp,
  Calendar as CalendarIcon,
  ChevronRight,
  ArrowLeft,
  Film,
  FileArchive,
  Video,
} from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import { PLATFORMS, APP_CONFIG } from '../lib/config';

const MONTHS_DEC26_DEC27 = [
  { year: 2026, month: 11, label: 'December 2026' },
  { year: 2027, month: 0, label: 'January 2027' },
  { year: 2027, month: 1, label: 'February 2027' },
  { year: 2027, month: 2, label: 'March 2027' },
  { year: 2027, month: 3, label: 'April 2027' },
  { year: 2027, month: 4, label: 'May 2027' },
  { year: 2027, month: 5, label: 'June 2027' },
  { year: 2027, month: 6, label: 'July 2027' },
  { year: 2027, month: 7, label: 'August 2027' },
  { year: 2027, month: 8, label: 'September 2027' },
  { year: 2027, month: 9, label: 'October 2027' },
  { year: 2027, month: 10, label: 'November 2027' },
  { year: 2027, month: 11, label: 'December 2027' },
];

export default function SettingsScreen({
  user,
  repoInfo,
  targets,
  scheduledQueue,
  onSaveScheduledQueue,
  onUploadBatchFile,
  secretsList,
  proxyUrl,
  theme,
  onSetTheme,
  onSaveProxyUrl,
  onSaveGeminiKey,
  installPrompt,
  onInstallPwa,
  onLogout,
}) {
  const [subView, setSubView] = useState('main'); // 'main' | 'profile' | 'files' | 'calendar' | 'github'

  // Profile state
  const [displayName, setDisplayName] = useState(
    () => localStorage.getItem('avs_profile_name') || user?.name || user?.login || ''
  );

  // File Attachment state
  const [videoFormat, setVideoFormat] = useState('short'); // 'short' | 'long'
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [videosPerDay, setVideosPerDay] = useState(2);
  const [startDate, setStartDate] = useState('2026-12-30');
  const [selectedTargets, setSelectedTargets] = useState(() =>
    PLATFORMS.filter((p) => p.supported && targets?.[p.id]?.connected).map((p) => p.id)
  );
  const [scheduling, setScheduling] = useState(false);

  // Calendar state
  const [monthIdx, setMonthIdx] = useState(0);
  const [selectedDate, setSelectedDate] = useState('2026-12-30');

  // GitHub Connection (hidden) state
  const [geminiKey, setGeminiKey] = useState('');
  const [proxyInput, setProxyInput] = useState(proxyUrl);
  const [metaAppId, setMetaAppId] = useState(
    () => localStorage.getItem('avs_meta_app_id') || APP_CONFIG.metaAppId
  );
  const [threadsAppId, setThreadsAppId] = useState(
    () => localStorage.getItem('avs_threads_app_id') || APP_CONFIG.threadsAppId
  );
  const [xClientId, setXClientId] = useState(
    () => localStorage.getItem('avs_x_client_id') || APP_CONFIG.xClientId
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const availablePlatforms = useMemo(() => {
    const connected = PLATFORMS.filter((p) => p.supported && targets?.[p.id]?.connected);
    return connected.length > 0 ? connected : PLATFORMS.filter((p) => p.id === 'youtube');
  }, [targets]);

  const queueItems = Array.isArray(scheduledQueue) ? scheduledQueue : [];

  const handleFilesPicked = (e) => {
    const files = Array.from(e.target.files || []);
    const mapped = files.map((f) => ({
      name: f.webkitRelativePath || f.name,
      sizeMb: (f.size / (1024 * 1024)).toFixed(2),
      sizeBytes: f.size,
      type: f.name.toLowerCase().endsWith('.zip') ? 'zip' : 'video',
      rawFile: f,
    }));
    setAttachedFiles(mapped);
  };

  /**
   * Exact daily batch distribution algorithm:
   * - Uploads video files (<= 24MB each) to scheduled_media/ in user's private repo
   * - Distributes N files sequentially across days at K videos/day (no duplicates on the same day).
   * - Last day receives the remainder (e.g. 3 videos @ 2/day => Day 1: 2, Day 2: 1).
   */
  const handleScheduleBatch = async () => {
    if (attachedFiles.length === 0) return;
    setScheduling(true);
    setMsg('');
    try {
      const perDay = Math.max(1, Number(videosPerDay) || 1);
      const baseDate = new Date(`${startDate}T00:00:00Z`);
      const targetIds = selectedTargets.length > 0 ? selectedTargets : ['youtube'];

      const newEntries = [];
      let dayOffset = 0;
      for (let i = 0; i < attachedFiles.length; i += perDay) {
        const chunk = attachedFiles.slice(i, i + perDay);
        const d = new Date(baseDate.getTime());
        d.setUTCDate(d.getUTCDate() + dayOffset);
        const dateStr = d.toISOString().slice(0, 10);

        for (const file of chunk) {
          let repoPath = '';
          if (onUploadBatchFile && file.rawFile && file.type === 'video' && file.sizeBytes <= 24 * 1024 * 1024) {
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
            repoPath = `scheduled_media/${dateStr}_${safeName}`;
            await onUploadBatchFile(repoPath, file.rawFile);
          }

          targetIds.forEach((pid) => {
            newEntries.push({
              id: `${dateStr}-${pid}-${file.name}`,
              date: dateStr,
              platform: pid,
              format: videoFormat,
              filename: file.name,
              repo_path: repoPath,
              title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
              time_ist: targets?.[pid]?.schedule_time || '07:30',
              status: 'scheduled',
            });
          });
        }
        dayOffset += 1;
      }

      const merged = [...queueItems, ...newEntries];
      await onSaveScheduledQueue(merged);
      setMsg(`Uploaded & scheduled ${attachedFiles.length} item(s) across ${dayOffset} day(s) starting ${startDate}!`);
      setAttachedFiles([]);
      setSelectedDate(startDate);
      setSubView('calendar');
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setScheduling(false);
    }
  };

  const handleSaveGemini = async (e) => {
    e.preventDefault();
    if (!geminiKey.trim()) return;
    setSaving(true);
    setMsg('');
    try {
      await onSaveGeminiKey(geminiKey.trim());
      setGeminiKey('');
      setMsg('GEMINI_API_KEY encrypted and stored in your private GitHub Secrets!');
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOAuthIds = () => {
    localStorage.setItem('avs_meta_app_id', metaAppId.trim());
    localStorage.setItem('avs_threads_app_id', threadsAppId.trim());
    localStorage.setItem('avs_x_client_id', xClientId.trim());
    onSaveProxyUrl(proxyInput.trim());
    setMsg('OAuth App IDs and Stateless Proxy URL saved!');
  };

  // Sub-view: Profile Edit
  if (subView === 'profile') {
    return (
      <AnimatedContent delay={0.03} className="space-y-4">
        <button
          onClick={() => setSubView('main')}
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
          className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Settings</span>
        </button>

        <SpotlightCard className="p-5 space-y-4">
          <h3 className="text-base font-bold" style={{ color: 'var(--text-strong)' }}>
            Edit Creator Profile
          </h3>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
              className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            onClick={() => {
              localStorage.setItem('avs_profile_name', displayName.trim());
              setMsg('Profile updated!');
              setSubView('main');
            }}
            style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
            className="font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
          >
            Save Profile
          </button>
        </SpotlightCard>
      </AnimatedContent>
    );
  }

  // Sub-view: File Attachment (Files, Folders & ZIP batches)
  if (subView === 'files') {
    return (
      <AnimatedContent delay={0.03} className="space-y-4">
        <button
          onClick={() => setSubView('main')}
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
          className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Settings</span>
        </button>

        <SpotlightCard className="p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-strong)' }}>
              File Attachment
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Attach individual videos, a folder batch, or a ZIP archive and schedule them across the calendar.
            </p>
          </div>

          {/* Short Video vs Long Video */}
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'short', label: 'Short Video (Reels / Shorts)', icon: Film },
              { id: 'long', label: 'Long Video (16:9)', icon: Video },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = videoFormat === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVideoFormat(opt.id)}
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-card)',
                  }}
                  className="p-3 rounded-xl border text-left flex items-center gap-2 cursor-pointer"
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pickers: File, Folder, ZIP */}
          <div className="grid grid-cols-3 gap-2">
            <label
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)', color: 'var(--text-strong)' }}
              className="border rounded-xl p-3 text-center text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <Film className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              Select Files
              <input type="file" multiple accept="video/*" onChange={handleFilesPicked} className="hidden" />
            </label>

            <label
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)', color: 'var(--text-strong)' }}
              className="border rounded-xl p-3 text-center text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <FolderUp className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              Select Folder
              <input type="file" webkitdirectory="true" directory="true" multiple onChange={handleFilesPicked} className="hidden" />
            </label>

            <label
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)', color: 'var(--text-strong)' }}
              className="border rounded-xl p-3 text-center text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <FileArchive className="w-4 h-4 mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              Select ZIP
              <input type="file" accept=".zip" onChange={handleFilesPicked} className="hidden" />
            </label>
          </div>

          {/* Dynamic Target Platforms */}
          <div className="space-y-1.5">
            <label className="block text-xs" style={{ color: 'var(--text-muted)' }}>
              Target Platforms ({availablePlatforms.length} available)
            </label>
            <div className="flex flex-wrap gap-2">
              {availablePlatforms.map((p) => {
                const checked = selectedTargets.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setSelectedTargets((prev) =>
                        checked ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                      )
                    }
                    style={{
                      backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor: checked ? 'var(--accent)' : 'var(--border-card)',
                      color: 'var(--text-strong)',
                    }}
                    className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="w-full border rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Videos Per Day
              </label>
              <input
                type="number"
                min={1}
                max={6}
                value={videosPerDay}
                onChange={(e) => setVideosPerDay(e.target.value)}
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="w-full border rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          {attachedFiles.length > 0 && (
            <div className="text-xs space-y-1 max-h-32 overflow-y-auto p-2 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <div className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                {attachedFiles.length} file(s) ready ({videoFormat}):
              </div>
              {attachedFiles.map((f, i) => (
                <div key={`${f.name}-${i}`} className="truncate font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  • {f.name} ({f.sizeMb} MB)
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={scheduling || attachedFiles.length === 0}
            onClick={handleScheduleBatch}
            style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
            className="w-full font-semibold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {scheduling ? 'Scheduling...' : 'Schedule Batch to Calendar'}
          </button>
        </SpotlightCard>
      </AnimatedContent>
    );
  }

  // Sub-view: Calendar (Dec 2026 - Dec 2027)
  if (subView === 'calendar') {
    const activeMonth = MONTHS_DEC26_DEC27[monthIdx];
    const daysInMonth = new Date(Date.UTC(activeMonth.year, activeMonth.month + 1, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(activeMonth.year, activeMonth.month, 1)).getUTCDay();
    const selectedDayItems = queueItems.filter((item) => item.date === selectedDate);

    return (
      <AnimatedContent delay={0.03} className="space-y-4">
        <button
          onClick={() => setSubView('main')}
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
          className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Settings</span>
        </button>

        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold" style={{ color: 'var(--text-strong)' }}>
              {activeMonth.label}
            </h3>
            <div className="flex gap-1.5">
              <button
                disabled={monthIdx === 0}
                onClick={() => setMonthIdx((i) => Math.max(0, i - 1))}
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
                className="border px-2.5 py-1 rounded-lg text-xs disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                disabled={monthIdx === MONTHS_DEC26_DEC27.length - 1}
                onClick={() => setMonthIdx((i) => Math.min(MONTHS_DEC26_DEC27.length - 1, i + 1))}
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
                className="border px-2.5 py-1 rounded-lg text-xs disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateStr = `${activeMonth.year}-${String(activeMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const count = queueItems.filter((q) => q.date === dateStr).length;
              const isSelected = selectedDate === dateStr;
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border-card)',
                    color: 'var(--text-strong)',
                  }}
                  className="rounded-xl border py-2 px-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <span className="text-xs font-semibold">{day}</span>
                  {count > 0 && (
                    <span
                      style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                      className="text-[9px] font-bold px-1.5 rounded-full"
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-card)' }}>
            <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
              Scheduled for {selectedDate}
            </div>
            {selectedDayItems.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No batch videos scheduled on this date. Use File Attachment to schedule.
              </p>
            ) : (
              selectedDayItems.map((item) => (
                <div
                  key={item.id}
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)' }}
                  className="rounded-xl border p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-strong)' }}>
                      {item.title}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {item.platform.toUpperCase()} • {item.time_ist} IST • {item.format}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </SpotlightCard>
      </AnimatedContent>
    );
  }

  // Sub-view: GitHub Connection & Cloud Secrets (Hidden by default)
  if (subView === 'github') {
    const hasGemini = secretsList.includes('GEMINI_API_KEY');
    const hasYouTube = secretsList.includes('YOUTUBE_TOKEN_JSON');
    return (
      <AnimatedContent delay={0.03} className="space-y-4">
        <button
          onClick={() => setSubView('main')}
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)', color: 'var(--text-main)' }}
          className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Settings</span>
        </button>

        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Encrypted Cloud Secrets ({repoInfo?.owner}/{repoInfo?.repo})</span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span
              style={
                hasGemini
                  ? { backgroundColor: 'var(--pill-active-bg)', color: 'var(--pill-active-text)' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
              }
              className="px-2.5 py-1 rounded-full font-medium"
            >
              GEMINI_API_KEY: {hasGemini ? 'Configured' : 'Missing'}
            </span>
            <span
              style={
                hasYouTube
                  ? { backgroundColor: 'var(--pill-active-bg)', color: 'var(--pill-active-text)' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
              }
              className="px-2.5 py-1 rounded-full font-medium"
            >
              YOUTUBE_TOKEN_JSON: {hasYouTube ? 'Configured' : 'Missing'}
            </span>
          </div>

          <form onSubmit={handleSaveGemini} className="space-y-2">
            <label className="block text-xs" style={{ color: 'var(--text-muted)' }}>
              Gemini API Key (Free Tier $0 — encrypted into GitHub Actions Secrets)
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIzaSy..."
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="flex-1 border rounded-xl px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving || !geminiKey.trim()}
                style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                className="inline-flex items-center gap-1.5 font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>Save</span>
              </button>
            </div>
          </form>

          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-card)' }}>
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
              <Server className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
              <span>Stateless OAuth Proxy &amp; Phase 2/3 App IDs (Zero Database)</span>
            </div>
            <input
              type="url"
              value={proxyInput}
              onChange={(e) => setProxyInput(e.target.value)}
              placeholder="OAuth Proxy URL"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
              className="w-full border rounded-xl px-3 py-2 text-xs font-mono"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={metaAppId}
                onChange={(e) => setMetaAppId(e.target.value)}
                placeholder="Meta App ID (FB/IG)"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="border rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={threadsAppId}
                onChange={(e) => setThreadsAppId(e.target.value)}
                placeholder="Threads App ID"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="border rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={xClientId}
                onChange={(e) => setXClientId(e.target.value)}
                placeholder="X Client ID"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                className="border rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveOAuthIds}
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-strong)' }}
              className="border text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
            >
              Save Proxy &amp; App IDs
            </button>
          </div>

          {msg && (
            <div
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--text-strong)' }}
              className="flex items-center gap-2 text-xs border rounded-xl px-3 py-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>{msg}</span>
            </div>
          )}
        </SpotlightCard>
      </AnimatedContent>
    );
  }

  // Main Settings View (matching Screenshot 5)
  return (
    <div className="space-y-4">
      {/* Profile Card */}
      <AnimatedContent delay={0.03}>
        <SpotlightCard
          onClick={() => setSubView('profile')}
          className="p-4 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            {user?.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.login}
                className="w-12 h-12 rounded-full border"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            ) : (
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center font-bold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {(user?.login || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold truncate" style={{ color: 'var(--text-strong)' }}>
                {displayName}
              </div>
              <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                @{user?.login} • Creator Studio
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <span>Edit</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </SpotlightCard>
      </AnimatedContent>

      {/* Grouped Settings Menu */}
      <AnimatedContent delay={0.06}>
        <SpotlightCard className="divide-y" style={{ borderColor: 'var(--border-card)' }}>
          {/* Appearance */}
          <div className="p-4 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-card)' }}>
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </div>
              <span className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                Appearance
              </span>
            </div>

            <div
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-card)' }}
              className="inline-flex p-1 rounded-xl border"
            >
              {['dark', 'light'].map((mode) => {
                const active = theme === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetTheme(mode)}
                    style={active ? { backgroundColor: 'var(--accent)', color: '#ffffff' } : { color: 'var(--text-muted)' }}
                    className="px-3.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition"
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* File Attachment */}
          <button
            type="button"
            onClick={() => setSubView('files')}
            style={{ borderColor: 'var(--border-card)' }}
            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <FolderUp className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                  File Attachment
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Files, Folders &amp; ZIP batches
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </button>

          {/* Calendar */}
          <button
            type="button"
            onClick={() => setSubView('calendar')}
            style={{ borderColor: 'var(--border-card)' }}
            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                  Calendar
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Dec 2026 – Dec 2027 Schedule ({queueItems.length} queued)
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </button>

          {/* GitHub Connection (Hidden) */}
          <button
            type="button"
            onClick={() => setSubView('github')}
            style={{ borderColor: 'var(--border-card)' }}
            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Github className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                  GitHub Connection
                </div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Connected (Hidden)
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </button>
        </SpotlightCard>
      </AnimatedContent>

      {/* PWA Install + Sign Out */}
      <div className="flex flex-wrap gap-3">
        {installPrompt && (
          <button
            onClick={onInstallPwa}
            style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
            className="flex-1 inline-flex items-center justify-center gap-2 font-semibold text-xs px-4 py-3 rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Install App</span>
          </button>
        )}
        <button
          onClick={onLogout}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold px-4 py-3 rounded-xl text-rose-500 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
