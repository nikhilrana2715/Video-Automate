import { useState, useEffect } from 'react';
import {
  Play,
  Square,
  Sparkles,
  Clock,
  Save,
  Eye,
  Zap,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import PlatformIcon from '../components/PlatformIcon';
import {
  PLATFORMS,
  LANGUAGES,
  TOPIC_PRESETS,
  VIDEO_LENGTHS,
  VIDEO_STYLES,
} from '../lib/config';

export default function MediaScreen({
  initialPlatform = null,
  targets,
  prompts,
  onSaveConfig,
  onTriggerRun,
}) {
  const [selectedPlatform, setSelectedPlatform] = useState(initialPlatform);

  const pTarget = selectedPlatform ? targets?.[selectedPlatform] || {} : {};
  const pPrompt = selectedPlatform ? prompts?.[selectedPlatform] || {} : {};

  const [topicPreset, setTopicPreset] = useState('motivational');
  const [customTopic, setCustomTopic] = useState('');
  const [language, setLanguage] = useState('hinglish');
  const [length, setLength] = useState('60s');
  const [style, setStyle] = useState('3d_pixar');
  const [scheduleTime, setScheduleTime] = useState('07:30');
  const [dailyQuota, setDailyQuota] = useState(1);
  const [automationEnabled, setAutomationEnabled] = useState(false);
  const [approvalMode, setApprovalMode] = useState('preview_approve');

  const [saving, setSaving] = useState(false);
  const [runningDemo, setRunningDemo] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!selectedPlatform) return;
    setTopicPreset(pPrompt.topic_preset || 'motivational');
    setCustomTopic(pPrompt.custom_topic || '');
    setLanguage(pPrompt.language || 'hinglish');
    setLength(pPrompt.length || '60s');
    setStyle(pPrompt.style || '3d_pixar');
    setScheduleTime(pTarget.schedule_time || '07:30');
    setDailyQuota(pTarget.daily_quota || 1);
    setAutomationEnabled(Boolean(pTarget.automation_enabled));
    setApprovalMode(pTarget.approval_mode || 'preview_approve');
    setToast('');
  }, [selectedPlatform]);

  const buildInstruction = () => {
    const topicText =
      topicPreset === 'custom' && customTopic.trim()
        ? customTopic.trim()
        : topicPreset === 'funny'
        ? 'Funny relatable comedy storytelling with unexpected punchlines'
        : 'High-energy motivational storytelling with mindset & life lessons';
    return `Create a ${length} ${language} video in ${style.replace('_', ' ')} style for ${selectedPlatform} on topic: ${topicText}.`;
  };

  const handleSave = async (nextAutomation = automationEnabled) => {
    if (!selectedPlatform) return;
    setSaving(true);
    setToast('');
    try {
      const updatedTargets = {
        ...targets,
        [selectedPlatform]: {
          ...pTarget,
          schedule_time: scheduleTime,
          daily_quota: Number(dailyQuota) || 1,
          automation_enabled: nextAutomation,
          approval_mode: approvalMode,
        },
      };
      const updatedPrompts = {
        ...prompts,
        [selectedPlatform]: {
          ...pPrompt,
          topic_preset: topicPreset,
          custom_topic: customTopic,
          language,
          length,
          style,
          system_instruction: buildInstruction(),
        },
      };
      await onSaveConfig(updatedTargets, updatedPrompts);
      setToast(`Saved ${selectedPlatform} settings to your cloud repository!`);
    } catch (err) {
      setToast(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutomation = async () => {
    const next = !automationEnabled;
    setAutomationEnabled(next);
    await handleSave(next);
  };

  const handleGeneratePreview = async () => {
    setRunningDemo(true);
    setToast('');
    try {
      await handleSave(automationEnabled);
      await onTriggerRun({
        test_one_each: 'true',
        dry_run: approvalMode === 'preview_approve' ? 'true' : 'false',
      });
      setToast(
        approvalMode === 'preview_approve'
          ? 'Preview generation started in GitHub Actions! Check Runs tab.'
          : 'Live upload run started in GitHub Actions! Check Runs tab.'
      );
    } catch (err) {
      setToast(`Error: ${err.message}`);
    } finally {
      setRunningDemo(false);
    }
  };

  if (!selectedPlatform) {
    return (
      <AnimatedContent delay={0.03}>
        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-strong)' }}>
              All Social Platforms
            </h2>
            <span
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
              }}
              className="text-[11px] font-semibold px-3 py-1 rounded-full"
            >
              {PLATFORMS.length} Platforms
            </span>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Tap any supported platform to customize its unique topic, language, style, daily IST schedule, or trigger a preview.
          </p>

          <div className="space-y-2.5">
            {PLATFORMS.map((p) => {
              const info = targets?.[p.id] || {};
              const isConnected = p.supported && Boolean(info.connected);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.supported}
                  onClick={() => p.supported && setSelectedPlatform(p.id)}
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                  className={`w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                    p.supported ? 'cursor-pointer hover:opacity-90' : 'opacity-75 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformIcon id={p.id} size={38} />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm" style={{ color: 'var(--text-strong)' }}>
                        {p.name}
                      </div>
                      <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {!p.supported
                          ? p.supportNote
                          : isConnected
                          ? `${info.channelTitle || info.username || 'Connected'} • ${
                              info.schedule_time || '07:30'
                            } IST`
                          : 'Tap to set topic & IST schedule'}
                      </div>
                    </div>
                  </div>

                  {p.supported ? (
                    <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--accent-text)' }}>
                      {isConnected ? 'Configure →' : 'Setup →'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-500 shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      Not supported
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </SpotlightCard>
      </AnimatedContent>
    );
  }

  const platformMeta = PLATFORMS.find((p) => p.id === selectedPlatform);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSelectedPlatform(null)}
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-card)',
            color: 'var(--text-main)',
          }}
          className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Platforms</span>
        </button>

        <button
          onClick={handleToggleAutomation}
          disabled={saving}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition ${
            automationEnabled
              ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
          }`}
        >
          {automationEnabled ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>
            {automationEnabled
              ? `Stop ${platformMeta?.name} Automation`
              : `Start ${platformMeta?.name} Automation`}
          </span>
        </button>
      </div>

      {/* Topic Settings */}
      <AnimatedContent delay={0.04}>
        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <span>1. {platformMeta?.name} Topic &amp; Style</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TOPIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setTopicPreset(preset.id)}
                style={{
                  backgroundColor: topicPreset === preset.id ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  borderColor: topicPreset === preset.id ? 'var(--accent)' : 'var(--border-card)',
                }}
                className="text-left p-3 rounded-xl border transition cursor-pointer"
              >
                <div className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
                  {preset.label}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {preset.desc}
                </div>
              </button>
            ))}
          </div>

          {topicPreset === 'custom' && (
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Custom Topic / Prompt
              </label>
              <textarea
                rows={2}
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g., Space mysteries in Hinglish with mind-blowing facts..."
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
                className="w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'Language', value: language, set: setLanguage, options: LANGUAGES },
              { label: 'Video Length', value: length, set: setLength, options: VIDEO_LENGTHS },
              { label: 'Visual Style', value: style, set: setStyle, options: VIDEO_STYLES },
            ].map((field) => (
              <div key={field.label}>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                  {field.label}
                </label>
                <select
                  value={field.value}
                  onChange={(e) => field.set(e.target.value)}
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm"
                >
                  {field.options.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </AnimatedContent>

      {/* Schedule & Approval Mode */}
      <AnimatedContent delay={0.08}>
        <SpotlightCard className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-strong)' }}>
            <Clock className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
            <span>2. Daily Schedule (IST) &amp; Upload Mode</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                Upload Time (IST)
              </label>
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
                className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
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
                value={dailyQuota}
                onChange={(e) => setDailyQuota(e.target.value)}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
                className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setApprovalMode('preview_approve')}
              style={{
                backgroundColor: approvalMode === 'preview_approve' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                borderColor: approvalMode === 'preview_approve' ? 'var(--accent)' : 'var(--border-card)',
              }}
              className="flex items-start gap-3 p-3 rounded-xl border text-left cursor-pointer"
            >
              <Eye className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
                  Preview &amp; Approve
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Generates video first so you can review before upload.
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setApprovalMode('full_auto')}
              style={{
                backgroundColor: approvalMode === 'full_auto' ? 'var(--pill-active-bg)' : 'var(--bg-subtle)',
                borderColor: approvalMode === 'full_auto' ? 'var(--pill-active-text)' : 'var(--border-card)',
              }}
              className="flex items-start gap-3 p-3 rounded-xl border text-left cursor-pointer"
            >
              <Zap className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--text-strong)' }}>
                  Full Auto
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Automatically generates and uploads at your IST schedule.
                </div>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleSave(automationEnabled)}
              disabled={saving}
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-strong)',
              }}
              className="inline-flex items-center gap-2 border text-sm font-medium px-4 py-2.5 rounded-xl cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Settings</span>
            </button>

            <button
              type="button"
              onClick={handleGeneratePreview}
              disabled={runningDemo}
              style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
              className="inline-flex items-center gap-2 font-semibold text-sm px-4 py-2.5 rounded-xl cursor-pointer"
            >
              {runningDemo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{approvalMode === 'preview_approve' ? 'Generate Test Preview' : 'Run 1 Video Live Now'}</span>
            </button>
          </div>

          {toast && (
            <div
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--text-strong)',
              }}
              className="flex items-center gap-2 text-xs border rounded-xl px-3.5 py-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-text)' }} />
              <span>{toast}</span>
            </div>
          )}
        </SpotlightCard>
      </AnimatedContent>
    </div>
  );
}
