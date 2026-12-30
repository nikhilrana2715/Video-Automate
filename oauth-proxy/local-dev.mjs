/**
 * AutoVideo Studio — Stateless OAuth Proxy (Local Dev Server)
 * Zero database, zero storage. Runs on http://localhost:8787
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = 8787;

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  let raw = '';
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw || '{}');
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON' });
  }

  if (req.url === '/github/token') {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID || body.client_id,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: body.code,
        redirect_uri: body.redirect_uri,
      }),
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/github/device/code') {
    const r = await fetch('https://github.com/login/device/code', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: body.client_id || process.env.GITHUB_CLIENT_ID,
        scope: body.scope || 'repo workflow',
      }),
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/github/device/token') {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: body.client_id || process.env.GITHUB_CLIENT_ID,
        device_code: body.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }),
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/google/token') {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || body.client_id,
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      code: body.code,
      grant_type: 'authorization_code',
      redirect_uri: body.redirect_uri,
    });
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/meta/token') {
    const params = new URLSearchParams({
      client_id: process.env.META_APP_ID || body.client_id || '',
      client_secret: process.env.META_APP_SECRET || '',
      redirect_uri: body.redirect_uri,
      code: body.code,
    });
    const r = await fetch(`https://graph.facebook.com/v21.0/oauth/access_token?${params.toString()}`);
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/threads/token') {
    const params = new URLSearchParams({
      client_id: process.env.THREADS_APP_ID || process.env.META_APP_ID || body.client_id || '',
      client_secret: process.env.THREADS_APP_SECRET || process.env.META_APP_SECRET || '',
      grant_type: 'authorization_code',
      redirect_uri: body.redirect_uri,
      code: body.code,
    });
    const r = await fetch('https://graph.threads.net/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.url === '/x/token') {
    const clientId = process.env.X_CLIENT_ID || body.client_id || '';
    const params = new URLSearchParams({
      code: body.code,
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: body.redirect_uri,
      code_verifier: body.code_verifier || 'challenge',
    });
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (process.env.X_CLIENT_SECRET) {
      headers.Authorization = `Basic ${Buffer.from(`${clientId}:${process.env.X_CLIENT_SECRET}`).toString('base64')}`;
    }
    const r = await fetch('https://api.twitter.com/2/oauth2/token', {
      method: 'POST',
      headers,
      body: params.toString(),
    });
    return sendJson(res, r.status, await r.json());
  }

  return sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Stateless OAuth Proxy running on http://localhost:${PORT} (0 DB, 0 storage)`);
});
