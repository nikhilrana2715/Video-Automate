import nacl from 'tweetnacl';
import { blake2b } from '@noble/hashes/blake2b';
import { APP_CONFIG } from './config';

const GH_API = 'https://api.github.com';

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64) {
  const binary = atob(b64.replace(/\n/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function getAuthenticatedUser(token) {
  const res = await fetch(`${GH_API}/user`, { headers: ghHeaders(token) });
  if (!res.ok) throw new Error('Invalid GitHub token or session expired');
  return res.json();
}

export async function listUserRepos(token) {
  const res = await fetch(`${GH_API}/user/repos?per_page=50&sort=updated`, {
    headers: ghHeaders(token),
  });
  if (!res.ok) throw new Error('Could not list GitHub repositories');
  return res.json();
}

export async function getFileContent(token, owner, repo, path) {
  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/contents/${path}`, {
    headers: ghHeaders(token),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed reading ${path}: ${res.status}`);
  const data = await res.json();
  return {
    sha: data.sha,
    text: fromBase64Utf8(data.content),
  };
}

export async function readRepoJson(token, owner, repo, path, fallback = null) {
  const file = await getFileContent(token, owner, repo, path);
  if (!file) return fallback;
  try {
    return JSON.parse(file.text);
  } catch {
    return fallback;
  }
}

export async function writeRepoFile(token, owner, repo, path, contentText, message) {
  const existing = await getFileContent(token, owner, repo, path);
  const body = {
    message: message || `Update ${path} from AutoVideo Studio`,
    content: toBase64Utf8(contentText),
  };
  if (existing?.sha) body.sha = existing.sha;

  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: ghHeaders(token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed writing ${path}`);
  }
  return res.json();
}

export async function writeRepoJson(token, owner, repo, path, obj, message) {
  return writeRepoFile(token, owner, repo, path, `${JSON.stringify(obj, null, 2)}\n`, message);
}

export async function writeRepoBinaryFile(token, owner, repo, path, fileObj, message) {
  const buf = await fileObj.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const contentB64 = btoa(binary);
  const existing = await getFileContent(token, owner, repo, path);
  const body = {
    message: message || `Upload ${path} from AutoVideo Studio`,
    content: contentB64,
  };
  if (existing?.sha) body.sha = existing.sha;

  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: ghHeaders(token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed uploading ${path}`);
  }
  return res.json();
}

/**
 * Encrypt secret client-side using repo's GitHub Actions public key (sealed box)
 * and store directly in GitHub Actions Encrypted Secrets. Zero DB, zero plaintext.
 */
export async function encryptAndSaveSecret(token, owner, repo, secretName, secretValue) {
  const keyRes = await fetch(`${GH_API}/repos/${owner}/${repo}/actions/secrets/public-key`, {
    headers: ghHeaders(token),
  });
  if (!keyRes.ok) {
    throw new Error('Could not fetch GitHub Actions public key (check repo permissions)');
  }
  const { key, key_id } = await keyRes.json();

  const messageBytes = new TextEncoder().encode(secretValue);
  const keyBytes = Uint8Array.from(atob(key), (c) => c.charCodeAt(0));
  const ephemeral = nacl.box.keyPair();
  const nonceInput = new Uint8Array(ephemeral.publicKey.length + keyBytes.length);
  nonceInput.set(ephemeral.publicKey, 0);
  nonceInput.set(keyBytes, ephemeral.publicKey.length);
  const nonce = blake2b(nonceInput, { dkLen: 24 });
  const boxed = nacl.box(messageBytes, nonce, keyBytes, ephemeral.secretKey);
  const sealed = new Uint8Array(ephemeral.publicKey.length + boxed.length);
  sealed.set(ephemeral.publicKey, 0);
  sealed.set(boxed, ephemeral.publicKey.length);
  let encryptedBin = '';
  for (let i = 0; i < sealed.length; i += 1) {
    encryptedBin += String.fromCharCode(sealed[i]);
  }
  const encrypted_value = btoa(encryptedBin);

  const putRes = await fetch(`${GH_API}/repos/${owner}/${repo}/actions/secrets/${secretName}`, {
    method: 'PUT',
    headers: ghHeaders(token),
    body: JSON.stringify({
      encrypted_value,
      key_id,
    }),
  });
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `Failed saving secret ${secretName}`);
  }
}

export async function deleteRepoSecret(token, owner, repo, secretName) {
  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/actions/secrets/${secretName}`, {
    method: 'DELETE',
    headers: ghHeaders(token),
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed deleting secret ${secretName}`);
  }
}

export async function listRepoSecrets(token, owner, repo) {
  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/actions/secrets`, {
    headers: ghHeaders(token),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.secrets || []).map((s) => s.name);
}

/**
 * Auto-provision private automation repo + workflows + backend + default config
 * for any logged-in GitHub user (no manual setup required).
 */
export async function ensureAutomationRepo(token, username, onProgress = () => {}) {
  const targetRepo =
    username.toLowerCase() === APP_CONFIG.templateOwner.toLowerCase()
      ? APP_CONFIG.templateRepo
      : APP_CONFIG.defaultUserRepo;

  onProgress(`Checking ${username}/${targetRepo}...`);
  const checkRes = await fetch(`${GH_API}/repos/${username}/${targetRepo}`, {
    headers: ghHeaders(token),
  });

  if (checkRes.status === 404) {
    onProgress(`Creating private automation repo ${username}/${targetRepo}...`);
    const createRes = await fetch(`${GH_API}/user/repos`, {
      method: 'POST',
      headers: ghHeaders(token),
      body: JSON.stringify({
        name: targetRepo,
        private: true,
        auto_init: true,
        description: 'AutoVideo Studio — Private cloud video automation pipeline',
      }),
    });
    if (!createRes.ok) {
      const err = await createRes.json().catch(() => ({}));
      throw new Error(err.message || 'Could not create private automation repository');
    }
    // Brief wait for GitHub to initialize main branch
    await new Promise((r) => setTimeout(r, 1500));
  } else if (!checkRes.ok) {
    throw new Error('Failed checking GitHub repository access');
  }

  // Ensure config/platform_targets.json exists
  const existingTargets = await readRepoJson(
    token,
    username,
    targetRepo,
    'config/platform_targets.json',
    null
  );

  if (!existingTargets) {
    onProgress('Initializing platform configuration...');
    await writeRepoJson(
      token,
      username,
      targetRepo,
      'config/platform_targets.json',
      {
        youtube: {
          url: '',
          channelId: '',
          channelTitle: '',
          connected: false,
          automation_enabled: false,
          schedule_time: '07:30',
          daily_quota: 1,
          approval_mode: 'preview_approve',
        },
        facebook: { connected: false, automation_enabled: false, schedule_time: '07:30', daily_quota: 1 },
        instagram: { connected: false, automation_enabled: false, schedule_time: '07:30', daily_quota: 1 },
        threads: { connected: false, automation_enabled: false, schedule_time: '07:30', daily_quota: 1 },
        x: { connected: false, automation_enabled: false, schedule_time: '07:30', daily_quota: 1 },
        whatsapp: { supported: false, reason: 'Official API does not support Status/Channels' },
      },
      'chore: initialize platform_targets.json'
    );
  }

  const existingPrompts = await readRepoJson(
    token,
    username,
    targetRepo,
    'config/platform_prompts.json',
    null
  );
  if (!existingPrompts) {
    onProgress('Initializing media topic presets...');
    await writeRepoJson(
      token,
      username,
      targetRepo,
      'config/platform_prompts.json',
      {
        youtube: {
          topic_preset: 'motivational',
          custom_topic: '',
          language: 'hinglish',
          length: '60s',
          style: '3d_pixar',
          system_instruction:
            'Create engaging Hinglish motivational short video with a strong 3-second hook and 3D Pixar-style visuals.',
        },
      },
      'chore: initialize platform_prompts.json'
    );
  }

  // Sync backend & workflow files from template if this is a brand-new user repo
  const existingWorkflow = await getFileContent(
    token,
    username,
    targetRepo,
    '.github/workflows/daily_upload.yml'
  );
  if (!existingWorkflow) {
    const filesToSync = [
      '.github/workflows/daily_upload.yml',
      '.github/workflows/delete_video.yml',
      'backend/requirements.txt',
      'backend/src/__init__.py',
      'backend/src/config.py',
      'backend/src/trends.py',
      'backend/src/metadata.py',
      'backend/src/claude_renderer.py',
      'backend/src/video_builder.py',
      'backend/src/publishers.py',
      'backend/src/deleter.py',
      'backend/src/main.py',
    ];
    for (const filePath of filesToSync) {
      onProgress(`Provisioning ${filePath}...`);
      const tmpl = await getFileContent(
        token,
        APP_CONFIG.templateOwner,
        APP_CONFIG.templateRepo,
        filePath
      );
      if (tmpl?.text) {
        await writeRepoFile(
          token,
          username,
          targetRepo,
          filePath,
          tmpl.text,
          `chore: provision ${filePath}`
        );
      }
    }
  }

  const existingRecent = await getFileContent(token, username, targetRepo, 'data/recent_videos.json');
  if (!existingRecent) {
    await writeRepoJson(token, username, targetRepo, 'data/recent_videos.json', [], 'chore: init recent_videos.json');
  }
  const existingQueue = await getFileContent(token, username, targetRepo, 'data/scheduled_queue.json');
  if (!existingQueue) {
    await writeRepoJson(token, username, targetRepo, 'data/scheduled_queue.json', [], 'chore: init scheduled_queue.json');
  }

  onProgress('Cloud workspace ready!');
  return { owner: username, repo: targetRepo };
}

export async function listWorkflowRuns(token, owner, repo) {
  const res = await fetch(`${GH_API}/repos/${owner}/${repo}/actions/runs?per_page=15`, {
    headers: ghHeaders(token),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.workflow_runs || [];
}

export async function dispatchWorkflow(token, owner, repo, workflowFile, inputs = {}) {
  const res = await fetch(
    `${GH_API}/repos/${owner}/${repo}/actions/workflows/${workflowFile}/dispatches`,
    {
      method: 'POST',
      headers: ghHeaders(token),
      body: JSON.stringify({ ref: 'main', inputs }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Failed dispatching ${workflowFile}`);
  }
}
