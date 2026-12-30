import { APP_CONFIG } from './config';

export function buildMetaOAuthUrl(platform, redirectUri, channelUrl) {
  const appId = localStorage.getItem('avs_meta_app_id') || APP_CONFIG.metaAppId;
  if (!appId) {
    throw new Error('Meta App ID is not configured. Add it in Settings → GitHub Connection → OAuth App IDs.');
  }
  const scopes =
    platform === 'instagram'
      ? 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement'
      : 'pages_show_list,pages_read_engagement,pages_manage_posts';

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    scope: scopes,
    response_type: 'code',
    state: btoa(JSON.stringify({ provider: `meta_${platform}`, channelUrl })),
  });
  return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
}

export async function exchangeMetaCode(proxyUrl, code, redirectUri) {
  const res = await fetch(`${proxyUrl.replace(/\/$/, '')}/meta/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, redirect_uri: redirectUri }),
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || data.error_description || 'Meta OAuth failed');
  }
  return data;
}

export async function fetchVerifiedFacebookPage(accessToken) {
  const res = await fetch(
    `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(
      accessToken
    )}`
  );
  const data = await res.json();
  const page = data.data?.[0];
  if (!page) {
    throw new Error('No Facebook Page found. Meta API requires a Facebook Page (personal profiles are not supported).');
  }
  return {
    pageId: page.id,
    pageName: page.name,
    pageAccessToken: page.access_token,
  };
}

export async function fetchVerifiedInstagramAccount(accessToken) {
  const res = await fetch(
    `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(
      accessToken
    )}`
  );
  const data = await res.json();
  const pageWithIg = (data.data || []).find((p) => p.instagram_business_account?.id);
  if (!pageWithIg) {
    throw new Error(
      'No Instagram Business/Creator account linked to a Facebook Page was found. Link your IG Business account to a Page first.'
    );
  }
  return {
    igAccountId: pageWithIg.instagram_business_account.id,
    igUsername: pageWithIg.instagram_business_account.username || 'Instagram Business',
    accessToken,
  };
}

export function buildThreadsOAuthUrl(redirectUri, channelUrl) {
  const appId = localStorage.getItem('avs_threads_app_id') || APP_CONFIG.threadsAppId || APP_CONFIG.metaAppId;
  if (!appId) {
    throw new Error('Threads App ID is not configured. Add it in Settings → GitHub Connection → OAuth App IDs.');
  }
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    scope: 'threads_basic,threads_content_publish',
    response_type: 'code',
    state: btoa(JSON.stringify({ provider: 'threads', channelUrl })),
  });
  return `https://threads.net/oauth/authorize?${params.toString()}`;
}

export async function exchangeThreadsCode(proxyUrl, code, redirectUri) {
  const res = await fetch(`${proxyUrl.replace(/\/$/, '')}/threads/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, redirect_uri: redirectUri }),
  });
  const data = await res.json();
  if (!res.ok || data.error_message || data.error) {
    throw new Error(data.error_message || data.error_description || 'Threads OAuth failed');
  }
  const meRes = await fetch(
    `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(data.access_token)}`
  );
  const me = await meRes.json();
  if (!me.id) throw new Error('Could not verify Threads profile');
  return {
    threadsUserId: me.id,
    username: me.username || 'threads_user',
    accessToken: data.access_token,
  };
}

export function buildXOAuthUrl(redirectUri, channelUrl) {
  const clientId = localStorage.getItem('avs_x_client_id') || APP_CONFIG.xClientId;
  if (!clientId) {
    throw new Error('X Client ID is not configured. Add it in Settings → GitHub Connection → OAuth App IDs.');
  }
  const verifier = 'autovideo_pkce_verifier_secret_2026';
  sessionStorage.setItem('avs_x_verifier', verifier);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'tweet.read tweet.write users.read offline.access',
    state: btoa(JSON.stringify({ provider: 'x_twitter', channelUrl })),
    code_challenge: verifier,
    code_challenge_method: 'plain',
  });
  return `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
}

export async function exchangeXCode(proxyUrl, code, redirectUri) {
  const verifier = sessionStorage.getItem('avs_x_verifier') || 'autovideo_pkce_verifier_secret_2026';
  const res = await fetch(`${proxyUrl.replace(/\/$/, '')}/x/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, redirect_uri: redirectUri, code_verifier: verifier }),
  });
  const data = await res.json();
  if (!res.ok || data.error || !data.access_token) {
    throw new Error(data.error_description || data.error || 'X OAuth failed');
  }
  const meRes = await fetch('https://api.twitter.com/2/users/me', {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  const me = await meRes.json();
  return {
    userId: me.data?.id || '',
    username: me.data?.username || 'x_user',
    tokenData: data,
  };
}
