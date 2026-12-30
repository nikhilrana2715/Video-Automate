import { APP_CONFIG } from './config';

const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/youtube.force-ssl',
].join(' ');

export function buildGoogleOAuthUrl(redirectUri, statePayload) {
  const params = new URLSearchParams({
    client_id: APP_CONFIG.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: btoa(JSON.stringify(statePayload)),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCode(proxyUrl, code, redirectUri) {
  let res;
  try {
    res = await fetch(`${proxyUrl.replace(/\/$/, '')}/google/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, redirect_uri: redirectUri }),
    });
  } catch (err) {
    throw new Error(`OAuth proxy unreachable (${proxyUrl}): ${err.message}`);
  }
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error_description || data.error || 'Google OAuth token exchange failed');
  }
  return data;
}

export async function fetchVerifiedYouTubeChannel(accessToken) {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Could not verify YouTube channel ownership');
  }
  const channel = data.items?.[0];
  if (!channel) {
    throw new Error('No YouTube channel found on this Google account');
  }
  return {
    channelId: channel.id,
    channelTitle: channel.snippet?.title || 'YouTube Channel',
    customUrl: channel.snippet?.customUrl || '',
    thumbnail: channel.snippet?.thumbnails?.default?.url || '',
    subscribers: channel.statistics?.subscriberCount || '0',
  };
}
