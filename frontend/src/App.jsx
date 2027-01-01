import { useEffect, useState, useCallback } from 'react';
import { Tv, PlusCircle, History, CloudDownload, Settings, WifiOff, Loader2 } from 'lucide-react';
import LoginScreen from './screens/LoginScreen';
import ChannelsScreen from './screens/ChannelsScreen';
import MediaScreen from './screens/MediaScreen';
import HistoryScreen from './screens/HistoryScreen';
import RunsScreen from './screens/RunsScreen';
import SettingsScreen from './screens/SettingsScreen';
import { APP_CONFIG } from './lib/config';
import {
  getAuthenticatedUser,
  ensureAutomationRepo,
  readRepoJson,
  writeRepoJson,
  writeRepoBinaryFile,
  encryptAndSaveSecret,
  deleteRepoSecret,
  listRepoSecrets,
  listWorkflowRuns,
  dispatchWorkflow,
} from './lib/github';
import { exchangeGoogleCode, fetchVerifiedYouTubeChannel } from './lib/youtube';
import {
  exchangeMetaCode,
  fetchVerifiedFacebookPage,
  fetchVerifiedInstagramAccount,
  exchangeThreadsCode,
  exchangeXCode,
} from './lib/socialOAuth';

const TABS = [
  { id: 'channels', label: 'Channels', icon: Tv },
  { id: 'media', label: 'Media', icon: PlusCircle },
  { id: 'history', label: 'History', icon: History },
  { id: 'runs', label: 'Runs', icon: CloudDownload },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function computeNextIstCountdown(scheduleTime = '07:30') {
  const [hh, mm] = (scheduleTime || '07:30').split(':').map((n) => parseInt(n, 10) || 0);
  const nowUtc = new Date();
  const istMs = nowUtc.getTime() + 330 * 60 * 1000;
  const istNow = new Date(istMs);
  const target = new Date(istMs);
  target.setUTCHours(hh, mm, 0, 0);
  if (target.getTime() <= istNow.getTime()) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  const diffMins = Math.max(0, Math.floor((target.getTime() - istNow.getTime()) / 60000));
  const h = Math.floor(diffMins / 60);
  const m = diffMins % 60;
  return `${h}h ${m}m`;
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('avs_theme') || 'dark');
  const [token, setToken] = useState(() => localStorage.getItem('avs_gh_token') || '');
  const [proxyUrl, setProxyUrl] = useState(() => {
    const saved = localStorage.getItem('avs_proxy_url');
    const isRemote =
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1';
    if (!saved || (isRemote && (saved.includes('localhost') || saved.includes('127.0.0.1')))) {
      return APP_CONFIG.defaultOAuthProxyUrl;
    }
    return saved;
  });
  const [user, setUser] = useState(null);
  const [repoInfo, setRepoInfo] = useState(null);
  const [targets, setTargets] = useState({});
  const [prompts, setPrompts] = useState({});
  const [history, setHistory] = useState([]);
  const [scheduledQueue, setScheduledQueue] = useState([]);
  const [runs, setRuns] = useState([]);
  const [secretsList, setSecretsList] = useState([]);

  const [activeTab, setActiveTab] = useState('channels');
  const [mediaInitialPlatform, setMediaInitialPlatform] = useState(null);
  const [provisioningStatus, setProvisioningStatus] = useState('');
  const [booting, setBooting] = useState(Boolean(token));
  const [offline, setOffline] = useState(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [globalError, setGlobalError] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('avs_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    const onInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  const loadWorkspaceData = useCallback(async (ghToken, owner, repo) => {
    const [t, p, h, q, r, s] = await Promise.all([
      readRepoJson(ghToken, owner, repo, 'config/platform_targets.json', {}).catch(() => ({})),
      readRepoJson(ghToken, owner, repo, 'config/platform_prompts.json', {}).catch(() => ({})),
      readRepoJson(ghToken, owner, repo, 'data/recent_videos.json', []).catch(() => []),
      readRepoJson(ghToken, owner, repo, 'data/scheduled_queue.json', []).catch(() => []),
      listWorkflowRuns(ghToken, owner, repo).catch(() => []),
      listRepoSecrets(ghToken, owner, repo).catch(() => []),
    ]);
    setTargets(t || {});
    setPrompts(p || {});
    setHistory(Array.isArray(h) ? h : h?.videos || []);
    setScheduledQueue(Array.isArray(q) ? q : []);
    setRuns(r || []);
    setSecretsList(s || []);
  }, []);

  const loginAndProvision = useCallback(
    async (ghToken) => {
      setProvisioningStatus('Verifying GitHub account...');
      const ghUser = await getAuthenticatedUser(ghToken);
      const repo = await ensureAutomationRepo(ghToken, ghUser.login, setProvisioningStatus);
      localStorage.setItem('avs_gh_token', ghToken);
      setToken(ghToken);
      setUser(ghUser);
      setRepoInfo(repo);
      await loadWorkspaceData(ghToken, repo.owner, repo.repo);
      setProvisioningStatus('');
      return { ghUser, repo };
    },
    [loadWorkspaceData]
  );

  // Handle OAuth Redirect Callbacks (Phase 1 YouTube, Phase 2 FB/IG, Phase 3 Threads/X)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const stateRaw = params.get('state');

    const init = async () => {
      try {
        if (code && stateRaw && token) {
          let state = {};
          try {
            state = JSON.parse(atob(stateRaw));
          } catch {
            state = {};
          }
          const redirectUri = `${window.location.origin}${window.location.pathname}`;
          window.history.replaceState({}, '', window.location.pathname);

          setBooting(true);
          const ghUser = await getAuthenticatedUser(token);
          const repo = await ensureAutomationRepo(token, ghUser.login);
          setUser(ghUser);
          setRepoInfo(repo);
          const currentTargets =
            (await readRepoJson(token, repo.owner, repo.repo, 'config/platform_targets.json', {})) || {};

          if (state.provider === 'google_youtube') {
            const tokenData = await exchangeGoogleCode(proxyUrl, code, redirectUri);
            const ytChannel = await fetchVerifiedYouTubeChannel(tokenData.access_token);
            await encryptAndSaveSecret(
              token,
              repo.owner,
              repo.repo,
              'YOUTUBE_TOKEN_JSON',
              JSON.stringify({
                token: tokenData.access_token,
                refresh_token: tokenData.refresh_token,
                token_uri: 'https://oauth2.googleapis.com/token',
                client_id: APP_CONFIG.googleClientId,
                scopes: (tokenData.scope || '').split(' '),
              })
            );
            currentTargets.youtube = {
              ...(currentTargets.youtube || {}),
              url: state.channelUrl || `https://youtube.com/${ytChannel.customUrl || `channel/${ytChannel.channelId}`}`,
              identifier: ytChannel.customUrl || ytChannel.channelId,
              channelId: ytChannel.channelId,
              channelTitle: ytChannel.channelTitle,
              customUrl: ytChannel.customUrl,
              connected: true,
              verified: true,
            };
          } else if (state.provider === 'meta_facebook') {
            const tokenData = await exchangeMetaCode(proxyUrl, code, redirectUri);
            const page = await fetchVerifiedFacebookPage(tokenData.access_token);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'FACEBOOK_PAGE_ACCESS_TOKEN', page.pageAccessToken);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'FACEBOOK_PAGE_ID', page.pageId);
            currentTargets.facebook = {
              ...(currentTargets.facebook || {}),
              url: state.channelUrl || `https://facebook.com/${page.pageId}`,
              channelId: page.pageId,
              channelTitle: page.pageName,
              connected: true,
            };
          } else if (state.provider === 'meta_instagram') {
            const tokenData = await exchangeMetaCode(proxyUrl, code, redirectUri);
            const ig = await fetchVerifiedInstagramAccount(tokenData.access_token);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'INSTAGRAM_ACCESS_TOKEN', ig.accessToken);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'INSTAGRAM_ACCOUNT_ID', ig.igAccountId);
            currentTargets.instagram = {
              ...(currentTargets.instagram || {}),
              url: state.channelUrl || `https://instagram.com/${ig.igUsername}`,
              channelId: ig.igAccountId,
              username: `@${ig.igUsername}`,
              connected: true,
            };
          } else if (state.provider === 'threads') {
            const th = await exchangeThreadsCode(proxyUrl, code, redirectUri);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'THREADS_ACCESS_TOKEN', th.accessToken);
            await encryptAndSaveSecret(token, repo.owner, repo.repo, 'THREADS_USER_ID', th.threadsUserId);
            currentTargets.threads = {
              ...(currentTargets.threads || {}),
              url: state.channelUrl || `https://threads.net/@${th.username}`,
              channelId: th.threadsUserId,
              username: `@${th.username}`,
              connected: true,
            };
          } else if (state.provider === 'x_twitter') {
            const xAuth = await exchangeXCode(proxyUrl, code, redirectUri);
            await encryptAndSaveSecret(
              token,
              repo.owner,
              repo.repo,
              'X_OAUTH_TOKEN_JSON',
              JSON.stringify(xAuth.tokenData)
            );
            currentTargets.x = {
              ...(currentTargets.x || {}),
              url: state.channelUrl || `https://x.com/${xAuth.username}`,
              channelId: xAuth.userId,
              username: `@${xAuth.username}`,
              connected: true,
            };
          }

          await writeRepoJson(
            token,
            repo.owner,
            repo.repo,
            'config/platform_targets.json',
            currentTargets,
            `feat: connect verified ${state.provider}`
          );
          await loadWorkspaceData(token, repo.owner, repo.repo);
          setBooting(false);
          return;
        }

        if (token) {
          await loginAndProvision(token);
        }
      } catch (err) {
        const msg = err.message || 'Initialization failed';
        if (msg.includes('Invalid GitHub token') || msg.includes('session expired')) {
          localStorage.removeItem('avs_gh_token');
          setToken('');
          setUser(null);
          setRepoInfo(null);
        } else {
          setGlobalError(msg);
        }
        setProvisioningStatus('');
      } finally {
        setBooting(false);
      }
    };

    init();
  }, []);

  const handleSaveTargets = async (nextTargets) => {
    await writeRepoJson(
      token,
      repoInfo.owner,
      repoInfo.repo,
      'config/platform_targets.json',
      nextTargets,
      'chore: update platform targets'
    );
    setTargets(nextTargets);
  };

  const handleSaveConfig = async (nextTargets, nextPrompts) => {
    await writeRepoJson(
      token,
      repoInfo.owner,
      repoInfo.repo,
      'config/platform_targets.json',
      nextTargets,
      'chore: update schedule & targets'
    );
    await writeRepoJson(
      token,
      repoInfo.owner,
      repoInfo.repo,
      'config/platform_prompts.json',
      nextPrompts,
      'chore: update topic & media prompts'
    );
    setTargets(nextTargets);
    setPrompts(nextPrompts);
  };

  const handleDisconnectPlatform = async (platformId) => {
    const secretMap = {
      youtube: ['YOUTUBE_TOKEN_JSON'],
      facebook: ['FACEBOOK_PAGE_ACCESS_TOKEN', 'FACEBOOK_PAGE_ID'],
      instagram: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_ACCOUNT_ID'],
      threads: ['THREADS_ACCESS_TOKEN', 'THREADS_USER_ID'],
      x: ['X_OAUTH_TOKEN_JSON'],
    };
    for (const sName of secretMap[platformId] || []) {
      await deleteRepoSecret(token, repoInfo.owner, repoInfo.repo, sName);
    }
    const updated = {
      ...targets,
      [platformId]: {
        ...(targets[platformId] || {}),
        connected: false,
        automation_enabled: false,
        channelId: '',
        channelTitle: '',
        username: '',
      },
    };
    await handleSaveTargets(updated);
    const s = await listRepoSecrets(token, repoInfo.owner, repoInfo.repo);
    setSecretsList(s);
  };

  const handleSaveScheduledQueue = async (nextQueue) => {
    await writeRepoJson(
      token,
      repoInfo.owner,
      repoInfo.repo,
      'data/scheduled_queue.json',
      nextQueue,
      'chore: update scheduled batch queue'
    );
    setScheduledQueue(nextQueue);
  };

  const handleDeleteVideo = async (item) => {
    await dispatchWorkflow(token, repoInfo.owner, repoInfo.repo, 'delete_video.yml', {
      platform: item.platform || 'youtube',
      video_id: item.video_id,
    });
    await loadWorkspaceData(token, repoInfo.owner, repoInfo.repo);
  };

  const handleLogout = () => {
    localStorage.removeItem('avs_gh_token');
    setToken('');
    setUser(null);
    setRepoInfo(null);
  };

  if (booting) {
    return (
      <div
        style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-main)' }}
        className="min-h-screen flex flex-col items-center justify-center gap-3"
      >
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent-text)' }} />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {provisioningStatus || 'Loading AutoVideo Studio...'}
        </p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <LoginScreen
        onLoginWithToken={loginAndProvision}
        proxyUrl={proxyUrl}
        provisioningStatus={provisioningStatus}
      />
    );
  }

  const nextCountdown = computeNextIstCountdown(targets?.youtube?.schedule_time || '07:30');

  return (
    <div
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-main)' }}
      className="min-h-screen pb-24 sm:pb-8 sm:pl-60 transition-colors duration-200"
    >
      {/* Desktop Sidebar */}
      <aside
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-card)',
        }}
        className="hidden sm:flex fixed inset-y-0 left-0 w-60 flex-col border-r p-4 justify-between"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <img src="./icon-192.png" alt="AutoVideo Studio" className="w-9 h-9 rounded-xl" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate" style={{ color: 'var(--text-strong)' }}>
                AutoVideo Studio
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                @{user.login} • Creator Suite
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    if (t.id === 'media') setMediaInitialPlatform(null);
                    setActiveTab(t.id);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                          borderColor: 'var(--accent)',
                        }
                      : { color: 'var(--text-muted)', borderColor: 'transparent' }
                  }
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium border transition cursor-pointer"
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="text-[11px] px-2 font-mono truncate" style={{ color: 'var(--text-muted)' }}>
          {repoInfo?.owner}/{repoInfo?.repo}
        </div>
      </aside>

      {/* Main Content */}
      <main className="max-w-xl mx-auto px-4 py-5 space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="./icon-192.png" alt="AutoVideo Studio" className="w-10 h-10 rounded-xl shrink-0 shadow-sm" />
            <div className="min-w-0">
              <div className="text-base font-bold truncate" style={{ color: 'var(--text-strong)' }}>
                AutoVideo Studio
              </div>
              <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                @{user.login} • Creator Suite
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-text)',
            }}
            className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border"
          >
            Next: {nextCountdown}
          </div>
        </header>

        {offline && (
          <div className="flex items-center gap-2 text-xs bg-amber-500/15 border border-amber-500/30 text-amber-500 px-3.5 py-2 rounded-xl">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline mode — cloud automation continues running on GitHub Actions.</span>
          </div>
        )}

        {globalError && (
          <div className="flex items-center justify-between text-xs bg-rose-500/15 border border-rose-500/30 text-rose-500 px-3.5 py-2 rounded-xl">
            <span>{globalError}</span>
            <button onClick={() => setGlobalError('')} className="underline ml-2 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'channels' && (
          <ChannelsScreen
            targets={targets}
            onSaveTargets={handleSaveTargets}
            onDisconnectPlatform={handleDisconnectPlatform}
            onGoToMedia={(pid) => {
              setMediaInitialPlatform(pid);
              setActiveTab('media');
            }}
          />
        )}

        {activeTab === 'media' && (
          <MediaScreen
            initialPlatform={mediaInitialPlatform}
            targets={targets}
            prompts={prompts}
            onSaveConfig={handleSaveConfig}
            onTriggerRun={(inputs) =>
              dispatchWorkflow(token, repoInfo.owner, repoInfo.repo, 'daily_upload.yml', inputs)
            }
          />
        )}

        {activeTab === 'history' && (
          <HistoryScreen
            history={history}
            onRefresh={() => loadWorkspaceData(token, repoInfo.owner, repoInfo.repo)}
            onDeleteVideo={handleDeleteVideo}
          />
        )}

        {activeTab === 'runs' && (
          <RunsScreen
            runs={runs}
            onRefresh={() => loadWorkspaceData(token, repoInfo.owner, repoInfo.repo)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            user={user}
            repoInfo={repoInfo}
            targets={targets}
            scheduledQueue={scheduledQueue}
            onSaveScheduledQueue={handleSaveScheduledQueue}
            onUploadBatchFile={(repoPath, fileObj) =>
              writeRepoBinaryFile(token, repoInfo.owner, repoInfo.repo, repoPath, fileObj, `chore: upload scheduled media ${repoPath}`)
            }
            secretsList={secretsList}
            proxyUrl={proxyUrl}
            theme={theme}
            onSetTheme={setTheme}
            onSaveProxyUrl={(url) => {
              localStorage.setItem('avs_proxy_url', url);
              setProxyUrl(url);
            }}
            onSaveGeminiKey={async (key) => {
              await encryptAndSaveSecret(token, repoInfo.owner, repoInfo.repo, 'GEMINI_API_KEY', key);
              const s = await listRepoSecrets(token, repoInfo.owner, repoInfo.repo);
              setSecretsList(s);
            }}
            onOpenChannels={() => setActiveTab('channels')}
            installPrompt={installPrompt}
            onInstallPwa={async () => {
              if (!installPrompt) return;
              await installPrompt.prompt();
              setInstallPrompt(null);
            }}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-card)',
        }}
        className="sm:hidden fixed bottom-0 inset-x-0 border-t flex justify-around py-2 px-1 z-40"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                if (t.id === 'media') setMediaInitialPlatform(null);
                setActiveTab(t.id);
              }}
              style={
                active
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }
                  : { color: 'var(--text-muted)' }
              }
              className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition"
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
