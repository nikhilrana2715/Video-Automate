import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  ExternalLink,
  Github,
  KeyRound,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Unplug,
  Youtube,
  AlertCircle,
} from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import BlurText from '../components/reactbits/BlurText';
import Magnet from '../components/reactbits/Magnet';
import { APP_CONFIG } from '../lib/config';

function StatusBadge({ done }) {
  return (
    <span
      style={
        done
          ? { backgroundColor: 'var(--pill-active-bg)', color: 'var(--pill-active-text)' }
          : {
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              borderColor: 'var(--border-subtle)',
            }
      }
      className="inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-transparent"
    >
      {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleDashed className="w-3.5 h-3.5" />}
      <span>{done ? 'Done' : 'Pending'}</span>
    </span>
  );
}

export default function GitHubConnection({
  user,
  repoInfo,
  targets,
  secretsList = [],
  proxyUrl = '',
  onSaveProxyUrl,
  onSaveGeminiKey,
  onOpenChannels,
  onDisconnect,
  onBack,
}) {
  const [geminiKey, setGeminiKey] = useState('');
  const [savingGemini, setSavingGemini] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState(null); // { type: 'success' | 'error', text: string }

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [proxyInput, setProxyInput] = useState(proxyUrl || APP_CONFIG.defaultOAuthProxyUrl);
  const [metaAppId, setMetaAppId] = useState(
    () => localStorage.getItem('avs_meta_app_id') || APP_CONFIG.metaAppId
  );
  const [threadsAppId, setThreadsAppId] = useState(
    () => localStorage.getItem('avs_threads_app_id') || APP_CONFIG.threadsAppId
  );
  const [xClientId, setXClientId] = useState(
    () => localStorage.getItem('avs_x_client_id') || APP_CONFIG.xClientId
  );
  const [advancedStatus, setAdvancedStatus] = useState('');

  useEffect(() => {
    setProxyInput(proxyUrl || APP_CONFIG.defaultOAuthProxyUrl);
  }, [proxyUrl]);

  const hasRepo = Boolean(repoInfo?.owner && repoInfo?.repo);
  const repoFullName = hasRepo ? `${repoInfo.owner}/${repoInfo.repo}` : '—';
  const repoUrl = hasRepo ? `https://github.com/${repoInfo.owner}/${repoInfo.repo}` : '';

  const step1Done = Boolean(user?.login && hasRepo);
  const step2Done = Array.isArray(secretsList) && secretsList.includes('GEMINI_API_KEY');
  const step3Done = Boolean(
    targets?.youtube?.connected ||
      (Array.isArray(secretsList) && secretsList.includes('YOUTUBE_TOKEN_JSON'))
  );

  const completedCount = [step1Done, step2Done, step3Done].filter(Boolean).length;
  const progressPct = Math.round((completedCount / 3) * 100);
  const youtubeLabel = targets?.youtube?.channelTitle || targets?.youtube?.identifier || '';

  const handleSaveGemini = async (e) => {
    e.preventDefault();
    const trimmed = geminiKey.trim();
    if (!trimmed) {
      setGeminiStatus({
        type: 'error',
        text: 'Pehle apni Gemini API key yahan paste karein.',
      });
      return;
    }

    setSavingGemini(true);
    setGeminiStatus(null);
    try {
      await onSaveGeminiKey?.(trimmed);
      setGeminiKey('');
      setGeminiStatus({
        type: 'success',
        text: 'Badhai ho! Gemini key save ho gayi hai aur ab aapka studio ready hai.',
      });
    } catch (err) {
      setGeminiStatus({
        type: 'error',
        text: `Key save nahi ho payi: ${err?.message || 'Dobara try karein.'}`,
      });
    } finally {
      setSavingGemini(false);
    }
  };

  const handleSaveAdvanced = (e) => {
    e.preventDefault();
    const nextProxyUrl = proxyInput.trim() || APP_CONFIG.defaultOAuthProxyUrl;
    localStorage.setItem('avs_meta_app_id', metaAppId.trim());
    localStorage.setItem('avs_threads_app_id', threadsAppId.trim());
    localStorage.setItem('avs_x_client_id', xClientId.trim());
    setProxyInput(nextProxyUrl);
    onSaveProxyUrl?.(nextProxyUrl);
    setAdvancedStatus('Advanced settings save ho gayi hain.');
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-x-hidden">
      {/* Top Bar */}
      <AnimatedContent delay={0.02}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onBack?.()}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
              color: 'var(--text-main)',
            }}
            className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer hover:opacity-90 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Settings</span>
          </button>

          <span
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-text)',
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{completedCount} of 3 complete</span>
          </span>
        </div>
      </AnimatedContent>

      {/* Checklist Header + Progress Bar */}
      <AnimatedContent delay={0.04}>
        <SpotlightCard
          className="p-4 sm:p-5 space-y-3.5"
          spotlightColor="rgba(217, 119, 6, 0.16)"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-text)' }}
              >
                Studio Setup Checklist
              </div>
              <h2
                className="text-lg font-bold tracking-tight"
                style={{ color: 'var(--text-strong)' }}
              >
                <BlurText text="GitHub Connection" delay={0.03} />
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Bas 3 aasaan steps poore karein — uske baad aapka video studio apne aap kaam
                karega.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span style={{ color: 'var(--text-muted)' }}>Setup progress</span>
              <span style={{ color: 'var(--accent-text)' }}>{completedCount} of 3 complete</span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-card)',
              }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, var(--accent), var(--accent-text))',
                }}
              />
            </div>
          </div>
        </SpotlightCard>
      </AnimatedContent>

      {/* Step 1: GitHub account */}
      <AnimatedContent delay={0.07}>
        <SpotlightCard
          className="p-4 sm:p-5 space-y-3.5"
          spotlightColor="rgba(217, 119, 6, 0.14)"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-text)',
                }}
              >
                <Github className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                  Step 1
                </div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                  GitHub account
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Aapka personal workspace jahan videos aur schedule safe rehte hain.
                </p>
              </div>
            </div>
            <StatusBadge done={step1Done} />
          </div>

          <div
            className="rounded-xl border p-3 space-y-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-card)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-muted)' }}>Username</span>
              <span
                className="font-semibold truncate max-w-[65%]"
                style={{ color: 'var(--text-strong)' }}
              >
                @{user?.login || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-muted)' }}>Repo</span>
              <span
                className="font-mono text-[11px] truncate max-w-[65%]"
                style={{ color: 'var(--text-main)' }}
              >
                {repoFullName}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
            {hasRepo ? (
              <a
                href={repoUrl}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-text)' }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
              >
                <span>View repo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span
                aria-disabled="true"
                style={{ color: 'var(--text-muted)' }}
                className="inline-flex items-center gap-1.5 text-xs font-medium opacity-60 select-none"
              >
                <span>View repo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            )}

            <Magnet>
              <button
                type="button"
                onClick={() => onDisconnect?.()}
                style={{
                  backgroundColor: 'rgba(244, 63, 94, 0.12)',
                  borderColor: 'rgba(244, 63, 94, 0.35)',
                }}
                className="inline-flex items-center justify-center gap-1.5 border text-rose-500 text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer hover:opacity-90 transition"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </Magnet>
          </div>
        </SpotlightCard>
      </AnimatedContent>

      {/* Step 2: Gemini API key */}
      <AnimatedContent delay={0.1}>
        <SpotlightCard
          className="p-4 sm:p-5 space-y-3.5"
          spotlightColor="rgba(217, 119, 6, 0.14)"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-text)',
                }}
              >
                <KeyRound className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                  Step 2
                </div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                  Gemini API key
                </h3>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Video script aur title likhne ke liye apni free Gemini key yahan save karein.
                </p>
              </div>
            </div>
            <StatusBadge done={step2Done} />
          </div>

          <div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--accent-text)' }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
            >
              <span>Get free key</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <form onSubmit={handleSaveGemini} className="flex items-center gap-2 w-full">
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => {
                setGeminiKey(e.target.value);
                if (geminiStatus) setGeminiStatus(null);
              }}
              placeholder={step2Done ? 'Nayi key daalkar update karein...' : 'AIzaSy...'}
              autoComplete="off"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)',
              }}
              className="min-w-0 flex-1 border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingGemini}
              style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
              className="inline-flex items-center justify-center gap-1.5 shrink-0 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer disabled:opacity-50 hover:opacity-95 transition"
            >
              {savingGemini ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>Save</span>
            </button>
          </form>

          {geminiStatus && (
            <div
              role="status"
              style={
                geminiStatus.type === 'success'
                  ? {
                      backgroundColor: 'var(--pill-active-bg)',
                      color: 'var(--pill-active-text)',
                      borderColor: 'var(--border-subtle)',
                    }
                  : {
                      backgroundColor: 'rgba(244, 63, 94, 0.12)',
                      color: '#f43f5e',
                      borderColor: 'rgba(244, 63, 94, 0.3)',
                    }
              }
              className="flex items-start gap-2 text-xs border rounded-xl px-3 py-2.5"
            >
              {geminiStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words min-w-0">{geminiStatus.text}</span>
            </div>
          )}
        </SpotlightCard>
      </AnimatedContent>

      {/* Step 3: YouTube channel */}
      <AnimatedContent delay={0.13}>
        <SpotlightCard
          className="p-4 sm:p-5 space-y-3.5"
          spotlightColor="rgba(217, 119, 6, 0.14)"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-text)',
                }}
              >
                <Youtube className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                  Step 3
                </div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-strong)' }}>
                  YouTube channel
                </h3>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {step3Done && youtubeLabel
                    ? `Connected: ${youtubeLabel}. Channel manage karne ke liye Channels tab kholein.`
                    : 'Apna YouTube channel jodein taaki naye videos seedhe upload ho sakein.'}
                </p>
              </div>
            </div>
            <StatusBadge done={step3Done} />
          </div>

          <div className="flex justify-end">
            <Magnet className="w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onOpenChannels?.()}
                style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer hover:opacity-95 transition"
              >
                <Youtube className="w-3.5 h-3.5" />
                <span>Connect channel</span>
              </button>
            </Magnet>
          </div>
        </SpotlightCard>
      </AnimatedContent>

      {/* Collapsed Advanced Section */}
      <AnimatedContent delay={0.16}>
        <SpotlightCard className="overflow-hidden" spotlightColor="rgba(217, 119, 6, 0.08)">
          <button
            type="button"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((v) => !v)}
            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90 transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-card)',
                  color: 'var(--accent-text)',
                }}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
                  Advanced
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  OAuth Proxy URL aur Meta / Threads / X App IDs (optional)
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                advancedOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--text-muted)' }}
            />
          </button>

          {advancedOpen && (
            <form
              onSubmit={handleSaveAdvanced}
              className="px-4 pb-4 pt-3 border-t space-y-3"
              style={{ borderColor: 'var(--border-card)' }}
            >
              <div className="space-y-1">
                <label className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  OAuth Proxy URL
                </label>
                <input
                  type="url"
                  value={proxyInput}
                  onChange={(e) => {
                    setProxyInput(e.target.value);
                    if (advancedStatus) setAdvancedStatus('');
                  }}
                  placeholder={APP_CONFIG.defaultOAuthProxyUrl}
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                  className="w-full border rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Meta App ID
                  </label>
                  <input
                    type="text"
                    value={metaAppId}
                    onChange={(e) => {
                      setMetaAppId(e.target.value);
                      if (advancedStatus) setAdvancedStatus('');
                    }}
                    placeholder="Meta App ID (FB/IG)"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                    className="w-full border rounded-xl px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Threads App ID
                  </label>
                  <input
                    type="text"
                    value={threadsAppId}
                    onChange={(e) => {
                      setThreadsAppId(e.target.value);
                      if (advancedStatus) setAdvancedStatus('');
                    }}
                    placeholder="Threads App ID"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                    className="w-full border rounded-xl px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    X Client ID
                  </label>
                  <input
                    type="text"
                    value={xClientId}
                    onChange={(e) => {
                      setXClientId(e.target.value);
                      if (advancedStatus) setAdvancedStatus('');
                    }}
                    placeholder="X Client ID"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                    className="w-full border rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-strong)',
                  }}
                  className="border text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer hover:opacity-90 transition"
                >
                  Save Advanced Settings
                </button>

                {advancedStatus && (
                  <span className="text-xs font-medium" style={{ color: 'var(--accent-text)' }}>
                    {advancedStatus}
                  </span>
                )}
              </div>
            </form>
          )}
        </SpotlightCard>
      </AnimatedContent>
    </div>
  );
}
