/**
 * AutoVideo Studio — Stateless OAuth Token Exchange Proxy (Cloudflare Worker)
 * ZERO database, ZERO KV, ZERO storage, $0 free tier.
 * Exchanges OAuth codes for GitHub, Google/YouTube, Meta (FB/IG), Threads, and X.
 */

const ALLOWED_ORIGINS = [
  'https://nikhilrana2715.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
];

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : '*';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '*';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
    }

    const url = new URL(request.url);
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers });
    }

    // 1. GitHub OAuth Web & Device Flow
    if (url.pathname === '/github/token') {
      const res = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: body.client_id || env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code: body.code,
          redirect_uri: body.redirect_uri,
        }),
      });
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    if (url.pathname === '/github/device/code') {
      const res = await fetch('https://github.com/login/device/code', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'AutoVideo-Studio-OAuth-Proxy',
        },
        body: JSON.stringify({
          client_id: body.client_id || env.GITHUB_CLIENT_ID || 'Ov23liGTkpSKFj0l5zxA',
          scope: body.scope || 'repo workflow',
        }),
      });
      const text = await res.text();
      return new Response(text, { status: res.status, headers });
    }

    if (url.pathname === '/github/device/token') {
      const res = await fetch('https://github.com/login/device/code'.replace('/device/code', '/oauth/access_token'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'AutoVideo-Studio-OAuth-Proxy',
        },
        body: JSON.stringify({
          client_id: body.client_id || env.GITHUB_CLIENT_ID || 'Ov23liGTkpSKFj0l5zxA',
          device_code: body.device_code,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        }),
      });
      const text = await res.text();
      return new Response(text, { status: res.status, headers });
    }

    // 2. Google / YouTube OAuth
    if (url.pathname === '/google/token') {
      const params = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code: body.code,
        grant_type: 'authorization_code',
        redirect_uri: body.redirect_uri,
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    if (url.pathname === '/google/refresh') {
      if (!body.refresh_token) {
        return new Response(JSON.stringify({ error: 'Missing refresh_token' }), { status: 400, headers });
      }
      const params = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: body.refresh_token,
        grant_type: 'refresh_token',
      });
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    // 3. Meta (Facebook Page + Instagram Business) OAuth
    if (url.pathname === '/meta/token') {
      const params = new URLSearchParams({
        client_id: env.META_APP_ID,
        client_secret: env.META_APP_SECRET,
        redirect_uri: body.redirect_uri,
        code: body.code,
      });
      const res = await fetch(`https://graph.facebook.com/v21.0/oauth/access_token?${params.toString()}`);
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    // 4. Meta Threads OAuth
    if (url.pathname === '/threads/token') {
      const params = new URLSearchParams({
        client_id: env.THREADS_APP_ID || env.META_APP_ID,
        client_secret: env.THREADS_APP_SECRET || env.META_APP_SECRET,
        grant_type: 'authorization_code',
        redirect_uri: body.redirect_uri,
        code: body.code,
      });
      const res = await fetch('https://graph.threads.net/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    // 5. X (Twitter) OAuth 2.0 PKCE
    if (url.pathname === '/x/token') {
      const params = new URLSearchParams({
        code: body.code,
        grant_type: 'authorization_code',
        client_id: env.X_CLIENT_ID,
        redirect_uri: body.redirect_uri,
        code_verifier: body.code_verifier || 'challenge',
      });
      const basicAuth = env.X_CLIENT_SECRET
        ? `Basic ${btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`)}`
        : undefined;
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          ...(basicAuth ? { Authorization: basicAuth } : {}),
        },
        body: params.toString(),
      });
      return new Response(JSON.stringify(await res.json()), { status: res.status, headers });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers });
  },
};
