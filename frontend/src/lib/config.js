export const APP_CONFIG = {
  appName: 'AutoVideo Studio',
  templateOwner: 'nikhilrana2715',
  templateRepo: 'Video-Automate',
  defaultUserRepo: 'autovideo-studio-automation',
  googleClientId:
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '1045672893610-hvcls8daub4j2e7hvjarjapafjtb2dbr.apps.googleusercontent.com',
  githubClientId: import.meta.env.VITE_GITHUB_CLIENT_ID || 'Ov23liGTkpSKFj0l5zxA',
  metaAppId: import.meta.env.VITE_META_APP_ID || '',
  threadsAppId: import.meta.env.VITE_THREADS_APP_ID || '',
  xClientId: import.meta.env.VITE_X_CLIENT_ID || '',
  defaultOAuthProxyUrl:
    import.meta.env.VITE_OAUTH_PROXY_URL || 'https://autovideo-oauth-proxy.mrs-stock.workers.dev',
};

export const PLATFORMS = [
  {
    id: 'youtube',
    name: 'YouTube',
    phase: 1,
    supported: true,
    supportNote: 'Official YouTube Data API v3 OAuth',
    accent: '#ef4444',
    placeholderUrl: 'https://youtube.com/@yourchannel',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    phase: 2,
    supported: true,
    supportNote: 'Official Meta Graph API (Page Reels)',
    accent: '#1877f2',
    placeholderUrl: 'https://facebook.com/yourpage',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    phase: 2,
    supported: true,
    supportNote: 'Official Instagram Graph API (Business/Creator)',
    accent: '#ec4899',
    placeholderUrl: 'https://instagram.com/yourhandle',
  },
  {
    id: 'threads',
    name: 'Threads',
    phase: 3,
    supported: true,
    supportNote: 'Official Meta Threads API',
    accent: '#a8a29e',
    placeholderUrl: 'https://threads.net/@yourhandle',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    phase: 3,
    supported: true,
    supportNote: 'Official X API v2 OAuth 2.0',
    accent: '#e7e5e4',
    placeholderUrl: 'https://x.com/yourhandle',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    phase: 4,
    supported: false,
    supportNote: 'Not supported — Official WhatsApp Cloud API does not allow Status or Channel video posting',
    accent: '#22c55e',
    placeholderUrl: 'Not supported by Official API',
  },
];

export const TOPIC_PRESETS = [
  { id: 'funny', label: 'Funny & Comedy', desc: 'Relatable humor, witty twists, punchy pacing' },
  { id: 'motivational', label: 'Motivational', desc: 'High-energy storytelling, mindset & discipline' },
  { id: 'custom', label: 'Custom Topic', desc: 'Define your own niche, series, or instructions' },
];

export const LANGUAGES = [
  { id: 'hinglish', label: 'Hinglish (Hindi + English)' },
  { id: 'hindi', label: 'Pure Hindi' },
  { id: 'english', label: 'English' },
];

export const VIDEO_LENGTHS = [
  { id: '30s', label: '30s Short / Reel' },
  { id: '60s', label: '60s Short / Reel' },
  { id: '3m', label: '3–5 min Long Video' },
];

export const VIDEO_STYLES = [
  { id: '3d_pixar', label: '3D Pixar-Style CGI' },
  { id: 'cinematic', label: 'Cinematic Storytelling' },
  { id: 'tech_explainer', label: 'Tech & Visual Explainer' },
];
