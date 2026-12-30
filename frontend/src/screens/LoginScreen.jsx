import { useState, useEffect, useRef } from 'react';
import {
  Github,
  Sparkles,
  ShieldCheck,
  Cloud,
  KeyRound,
  Loader2,
  ArrowRight,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  RefreshCw,
} from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import BlurText from '../components/reactbits/BlurText';
import ShinyText from '../components/reactbits/ShinyText';
import Magnet from '../components/reactbits/Magnet';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import { APP_CONFIG } from '../lib/config';

export default function LoginScreen({ onLoginWithToken, proxyUrl, provisioningStatus }) {
  const [showTokenBox, setShowTokenBox] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [clientIdInput, setClientIdInput] = useState(APP_CONFIG.githubClientId);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // GitHub Device Flow state (approve with code on phone or browser)
  const [deviceState, setDeviceState] = useState(null);
  const [copied, setCopied] = useState(false);
  const [checkingNow, setCheckingNow] = useState(false);
  const pollTimerRef = useRef(null);
  const cancelledRef = useRef(false);

  const clearPoll = () => {
    cancelledRef.current = true;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPoll();
  }, []);

  const pollDeviceToken = async (cid, deviceCode, fallbackIntervalMs = 6000) => {
    if (cancelledRef.current) return;
    try {
      const pollRes = await fetch(`${proxyUrl.replace(/\/$/, '')}/github/device/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: cid, device_code: deviceCode }),
      });
      const pollData = await pollRes.json();
      if (cancelledRef.current) return;

      if (pollData.access_token) {
        clearPoll();
        setDeviceState(null);
        await onLoginWithToken(pollData.access_token);
        return;
      }

      if (pollData.error === 'authorization_pending') {
        pollTimerRef.current = setTimeout(
          () => pollDeviceToken(cid, deviceCode, fallbackIntervalMs),
          fallbackIntervalMs
        );
        return;
      }

      if (pollData.error === 'slow_down') {
        const nextDelay = Math.max(((pollData.interval || 10) + 1) * 1000, fallbackIntervalMs + 5000);
        pollTimerRef.current = setTimeout(
          () => pollDeviceToken(cid, deviceCode, nextDelay),
          nextDelay
        );
        return;
      }

      if (pollData.error) {
        clearPoll();
        setDeviceState(null);
        setError(pollData.error_description || pollData.error);
      }
    } catch {
      if (!cancelledRef.current) {
        pollTimerRef.current = setTimeout(
          () => pollDeviceToken(cid, deviceCode, fallbackIntervalMs),
          fallbackIntervalMs
        );
      }
    }
  };

  const startDeviceFlow = async () => {
    setError('');
    const cid = (clientIdInput || APP_CONFIG.githubClientId || '').trim();
    if (!cid) {
      setShowTokenBox(true);
      setError('GitHub OAuth Client ID is not configured yet. Add Client ID below or use Direct Token.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${proxyUrl.replace(/\/$/, '')}/github/device/code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: cid, scope: 'repo workflow' }),
      });
      const text = await res.text();
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Proxy returned HTTP ${res.status}: ${text.slice(0, 120)}`);
      }
      if (!res.ok || data.error || !data.device_code) {
        throw new Error(
          data.error_description || data.error || `GitHub Device Flow failed (HTTP ${res.status})`
        );
      }

      const initialIntervalMs = Math.max(((data.interval || 5) + 1.5) * 1000, 6500);
      cancelledRef.current = false;
      setDeviceState({
        clientId: cid,
        userCode: data.user_code,
        verificationUri: data.verification_uri || 'https://github.com/login/device',
        deviceCode: data.device_code,
        intervalMs: initialIntervalMs,
      });

      pollTimerRef.current = setTimeout(
        () => pollDeviceToken(cid, data.device_code, initialIntervalMs),
        initialIntervalMs
      );
    } catch (err) {
      setError(err.message || 'Failed starting GitHub login');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCheckNow = async () => {
    if (!deviceState) return;
    setCheckingNow(true);
    try {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      await pollDeviceToken(deviceState.clientId, deviceState.deviceCode, deviceState.intervalMs);
    } finally {
      setCheckingNow(false);
    }
  };

  const handleCopyCode = async () => {
    if (!deviceState?.userCode) return;
    await navigator.clipboard.writeText(deviceState.userCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    setError('');
    setLoading(true);
    try {
      await onLoginWithToken(manualToken.trim());
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Warm ambient studio glow (no generic AI blue) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[620px] h-[360px] rounded-full bg-amber-500/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[380px] h-[280px] rounded-full bg-orange-700/10 blur-[110px]" />
      </div>

      <div className="w-full max-w-md relative z-10 space-y-6">
        <AnimatedContent delay={0.05} className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/25 bg-amber-500/10 text-amber-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <ShinyText text="Cloud-Native Creator Automation" />
          </div>

          <h1
            className="text-4xl sm:text-5xl font-normal tracking-tight text-[#f8f3eb]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            <BlurText text="AutoVideo Studio" />
          </h1>

          <p className="text-sm text-[#a69a8e] max-w-sm mx-auto leading-relaxed">
            Connect your GitHub account once. We auto-provision your private cloud pipeline so videos generate &amp; upload on schedule — even when your phone is off.
          </p>
        </AnimatedContent>

        <AnimatedContent delay={0.14}>
          <SpotlightCard className="p-6 space-y-5">
            {provisioningStatus ? (
              <div className="py-6 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
                <p className="text-sm font-medium text-[#f5efe6]">Setting up your cloud studio...</p>
                <p className="text-xs font-mono text-amber-300/80">{provisioningStatus}</p>
              </div>
            ) : deviceState ? (
              <div className="space-y-4 text-center py-2">
                <div className="inline-flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 px-3 py-1 rounded-full">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Approve on Phone or Browser</span>
                </div>
                <p className="text-xs text-[#b8aba0]">
                  Enter this code on GitHub to connect your account:
                </p>
                <div className="flex items-center justify-center gap-2">
                  <div className="text-2xl font-mono font-bold tracking-widest text-[#f8f3eb] bg-[#0e0c0a] border border-amber-500/40 px-5 py-3 rounded-xl">
                    {deviceState.userCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-3 rounded-xl bg-[#241e18] hover:bg-[#312820] border border-[#3a3026] text-[#f5efe6] cursor-pointer"
                    title="Copy code"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                <a
                  href={deviceState.verificationUri}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#0e0c0a] font-semibold py-3 px-4 rounded-xl transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open github.com/login/device</span>
                </a>

                <button
                  type="button"
                  onClick={handleManualCheckNow}
                  disabled={checkingNow}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#241e18] hover:bg-[#312820] border border-[#3a3026] text-xs font-medium py-2.5 px-4 rounded-xl text-[#f5efe6] cursor-pointer"
                >
                  {checkingNow ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>I&apos;ve Approved — Connect Now</span>
                </button>

                <div className="flex items-center justify-center gap-2 text-xs text-[#8f8377]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  <span>Waiting for you to approve on GitHub...</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clearPoll();
                    setDeviceState(null);
                  }}
                  className="text-xs text-[#8f8377] hover:text-[#f5efe6] underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-2.5 pb-1 text-xs text-[#b8aba0]">
                  <div className="flex items-center gap-2.5">
                    <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Zero database, zero server fees — runs in your GitHub Actions</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Tokens encrypted client-side into your private repo Secrets</span>
                  </div>
                </div>

                <Magnet className="w-full">
                  <button
                    onClick={startDeviceFlow}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#0e0c0a] font-semibold py-3 px-4 rounded-xl transition shadow-lg shadow-amber-500/15 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Github className="w-5 h-5" />}
                    <span>Continue with GitHub</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </Magnet>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => setShowTokenBox((v) => !v)}
                    className="text-xs text-[#8f8377] hover:text-amber-300 transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{showTokenBox ? 'Hide direct token login' : 'Or connect with GitHub Token'}</span>
                  </button>
                </div>

                {showTokenBox && (
                  <form onSubmit={handleManualSubmit} className="space-y-3 pt-2 border-t border-[#2a231c]">
                    {!APP_CONFIG.githubClientId && (
                      <div>
                        <label className="block text-[11px] text-[#8f8377] mb-1">
                          Optional GitHub OAuth Client ID (Proxy: {proxyUrl})
                        </label>
                        <input
                          type="text"
                          value={clientIdInput}
                          onChange={(e) => setClientIdInput(e.target.value)}
                          placeholder="Ov23li..."
                          className="w-full bg-[#0e0c0a] border border-[#2e261f] rounded-xl px-3 py-2 text-xs text-[#f5efe6] focus:outline-none focus:border-amber-500/60"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] text-[#8f8377] mb-1">
                        GitHub Personal Access Token (repo + workflow scope)
                      </label>
                      <input
                        type="password"
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="ghp_... or github_pat_..."
                        className="w-full bg-[#0e0c0a] border border-[#2e261f] rounded-xl px-3 py-2.5 text-sm text-[#f5efe6] focus:outline-none focus:border-amber-500/60"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading || !manualToken.trim()}
                      className="w-full py-2.5 rounded-xl bg-[#241e18] hover:bg-[#312820] border border-[#3a3026] text-sm font-medium text-[#f5efe6] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Verify &amp; Provision Workspace</span>
                    </button>
                  </form>
                )}

                {error && (
                  <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}
              </>
            )}
          </SpotlightCard>
        </AnimatedContent>
      </div>
    </div>
  );
}
