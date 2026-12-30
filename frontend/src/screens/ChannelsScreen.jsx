import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Unplug,
  ChevronRight,
} from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import PlatformIcon from '../components/PlatformIcon';
import { PLATFORMS } from '../lib/config';
import { buildGoogleOAuthUrl } from '../lib/youtube';
import { buildMetaOAuthUrl, buildThreadsOAuthUrl, buildXOAuthUrl } from '../lib/socialOAuth';

export default function ChannelsScreen({
  targets,
  onSaveTargets,
  onDisconnectPlatform,
  onGoToMedia,
}) {
  const [urlInputs, setUrlInputs] = useState(() => ({
    youtube: targets?.youtube?.url || '',
    facebook: targets?.facebook?.url || '',
    instagram: targets?.instagram?.url || '',
    threads: targets?.threads?.url || '',
    x: targets?.x?.url || '',
  }));
  const [error, setError] = useState('');
  const [connectingId, setConnectingId] = useState('');

  const supportedPlatforms = PLATFORMS.filter((p) => p.supported);
  const connectedPlatforms = supportedPlatforms.filter((p) => targets?.[p.id]?.connected);
  const totalDailyVideos = connectedPlatforms.reduce(
    (sum, p) => sum + Number(targets?.[p.id]?.daily_quota || 1),
    0
  );
  const anyActive = connectedPlatforms.some((p) => targets?.[p.id]?.automation_enabled);
  const nextIst = targets?.youtube?.schedule_time || '07:30';

  const handleConnect = async (platformId) => {
    setError('');
    setConnectingId(platformId);
    try {
      const channelUrl = (urlInputs[platformId] || '').trim();
      const updated = {
        ...targets,
        [platformId]: {
          ...(targets?.[platformId] || {}),
          url: channelUrl,
        },
      };
      await onSaveTargets(updated);

      const redirectUri = `${window.location.origin}${window.location.pathname}`;
      if (platformId === 'youtube') {
        window.location.href = buildGoogleOAuthUrl(redirectUri, {
          provider: 'google_youtube',
          channelUrl,
        });
      } else if (platformId === 'facebook' || platformId === 'instagram') {
        window.location.href = buildMetaOAuthUrl(platformId, redirectUri, channelUrl);
      } else if (platformId === 'threads') {
        window.location.href = buildThreadsOAuthUrl(redirectUri, channelUrl);
      } else if (platformId === 'x') {
        window.location.href = buildXOAuthUrl(redirectUri, channelUrl);
      }
    } catch (err) {
      setError(err.message || `Could not start ${platformId} OAuth`);
      setConnectingId('');
    }
  };

  return (
    <div className="space-y-4">
      <AnimatedContent delay={0.03}>
        <SpotlightCard className="p-5 space-y-5">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-strong)' }}>
              Creator Dashboard
            </h2>
            <span
              style={{
                backgroundColor: anyActive ? 'var(--pill-active-bg)' : 'var(--bg-subtle)',
                color: anyActive ? 'var(--pill-active-text)' : 'var(--text-muted)',
              }}
              className="text-[11px] font-semibold px-3 py-1 rounded-full"
            >
              {anyActive ? 'ACTIVE (Daily)' : 'PAUSED'}
            </span>
          </div>

          {/* 3-Stat Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { value: connectedPlatforms.length, label: 'CHANNELS' },
              { value: totalDailyVideos, label: 'DAILY VIDEOS' },
              { value: nextIst, label: 'NEXT IST' },
            ].map((stat) => (
              <div
                key={stat.label}
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-card)',
                }}
                className="rounded-xl border py-3 px-2 text-center"
              >
                <div className="text-lg font-bold" style={{ color: 'var(--accent-text)' }}>
                  {stat.value}
                </div>
                <div className="text-[10px] font-semibold tracking-wider mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="text-xs bg-rose-500/15 border border-rose-500/30 text-rose-500 px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          {/* All Platforms */}
          <div className="space-y-3">
            <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--accent-text)' }}>
              Connected Channels (Official OAuth)
            </div>

            {PLATFORMS.map((platform) => {
              const pData = targets?.[platform.id] || {};
              const isConnected = platform.supported && Boolean(pData.connected);

              return (
                <div
                  key={platform.id}
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                  className="rounded-2xl border p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlatformIcon id={platform.id} size={40} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm" style={{ color: 'var(--text-strong)' }}>
                            {platform.name}
                          </span>
                          <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                            P{platform.phase}
                          </span>
                        </div>
                        <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          {!platform.supported
                            ? platform.supportNote
                            : isConnected
                            ? `${pData.channelTitle || pData.username || 'Verified'} • ${pData.daily_quota || 1}/day • ${
                                pData.schedule_time || '07:30'
                              } IST`
                            : platform.supportNote}
                        </div>
                      </div>
                    </div>

                    {!platform.supported ? (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/25">
                        <AlertTriangle className="w-3 h-3" />
                        Not supported
                      </span>
                    ) : isConnected ? (
                      <span
                        style={{
                          backgroundColor: 'var(--pill-active-bg)',
                          color: 'var(--pill-active-text)',
                        }}
                        className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Connected
                      </span>
                    ) : (
                      <span
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-muted)',
                          borderColor: 'var(--border-subtle)',
                        }}
                        className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border"
                      >
                        <XCircle className="w-3 h-3" />
                        Not Connected
                      </span>
                    )}
                  </div>

                  {platform.supported && (
                    <>
                      <input
                        type="url"
                        value={urlInputs[platform.id] || ''}
                        onChange={(e) =>
                          setUrlInputs((prev) => ({ ...prev, [platform.id]: e.target.value }))
                        }
                        placeholder={platform.placeholderUrl}
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)',
                        }}
                        className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none"
                      />

                      <div className="flex flex-wrap gap-2">
                        {!isConnected ? (
                          <button
                            onClick={() => handleConnect(platform.id)}
                            disabled={connectingId === platform.id}
                            style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                            className="flex-1 inline-flex items-center justify-center gap-2 font-semibold text-xs px-4 py-2 rounded-xl cursor-pointer transition hover:opacity-90"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Connect {platform.name} OAuth</span>
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => onGoToMedia(platform.id)}
                              style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                              className="inline-flex items-center gap-1.5 font-semibold text-xs px-3.5 py-2 rounded-xl cursor-pointer"
                            >
                              <span>Topic &amp; Schedule</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleConnect(platform.id)}
                              style={{
                                backgroundColor: 'var(--bg-card)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-main)',
                              }}
                              className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Reconnect</span>
                            </button>
                            <button
                              onClick={() => onDisconnectPlatform(platform.id)}
                              className="inline-flex items-center gap-1.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-medium px-3 py-2 rounded-xl text-rose-500 cursor-pointer"
                            >
                              <Unplug className="w-3 h-3" />
                              <span>Disconnect</span>
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </SpotlightCard>
      </AnimatedContent>
    </div>
  );
}
