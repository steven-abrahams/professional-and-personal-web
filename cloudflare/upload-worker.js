const OWNER = 'steven-abrahams';
const REPO = 'professional-and-personal-web';
const BRANCH = 'main';
const HOST = 'www.stevenabrahams.com';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const REDIRECT_URI = `https://${HOST}/upload-api/callback`;
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_REQUEST_BYTES = 5 * 1024 * 1024;
const MAX_CHANGE_BYTES = 4 * 1024 * 1024;

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

function cookie(request, name) {
  const value = request.headers.get('Cookie') || '';
  return value.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) || '';
}

function setCookie(name, value, path, maxAge, httpOnly = true) {
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; Secure; SameSite=Lax${httpOnly ? '; HttpOnly' : ''}`;
}

function clearCookie(name, path) {
  return setCookie(name, '', path, 0);
}

function randomId() {
  return crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
}

function githubHeaders(token, content = false) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'portfolio-uploader',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(content ? { 'Content-Type': 'application/json' } : {}),
  };
}

async function github(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...githubHeaders(token, Boolean(options.body)), ...options.headers },
    cache: 'no-store',
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.message || `GitHub returned HTTP ${response.status}.`);
  }
  return body;
}

async function getSession(request, env) {
  const id = cookie(request, 'upload_session');
  if (!/^[a-f0-9]{64}$/.test(id)) return null;
  const session = await env.UPLOADER_SESSIONS.get(`session:${id}`, 'json');
  return session?.token && session.login?.toLowerCase() === OWNER ? { id, ...session } : null;
}

async function startLogin(env) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.UPLOADER_SESSIONS) {
    return new Response('Uploader authentication is not configured.', { status: 503 });
  }
  const state = randomId();
  const target = new URL('https://github.com/login/oauth/authorize');
  target.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  target.searchParams.set('redirect_uri', REDIRECT_URI);
  target.searchParams.set('scope', 'public_repo');
  target.searchParams.set('state', state);
  target.searchParams.set('allow_signup', 'false');
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.href,
      'Set-Cookie': setCookie('upload_oauth_state', state, '/upload-api/callback', 300),
      'Cache-Control': 'no-store',
    },
  });
}

async function finishLogin(request, env, url) {
  const state = cookie(request, 'upload_oauth_state');
  const code = url.searchParams.get('code');
  const receivedState = url.searchParams.get('state');
  const clearState = clearCookie('upload_oauth_state', '/upload-api/callback');
  if (!state || !receivedState || state !== receivedState || !code) {
    return new Response('GitHub sign-in did not pass state validation. Return to the uploader and try again.', {
      status: 400,
      headers: { 'Set-Cookie': clearState, 'Cache-Control': 'no-store' },
    });
  }
  const tokenResult = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: REDIRECT_URI,
    }),
    cache: 'no-store',
  }).then((response) => response.json());
  if (!tokenResult.access_token) {
    console.error('GitHub OAuth token exchange failed:', tokenResult.error || 'missing access token', tokenResult.error_description || '');
    return new Response('GitHub did not issue an access token. Check the OAuth app credentials and try again.', {
      status: 502,
      headers: { 'Set-Cookie': clearState, 'Cache-Control': 'no-store' },
    });
  }
  const scopes = new Set((tokenResult.scope || '').split(/[,\s]+/).filter(Boolean));
  if (!scopes.has('public_repo')) {
    console.error('GitHub OAuth token is missing public_repo scope. Granted scopes:', tokenResult.scope || '(none)');
    return new Response('GitHub did not grant the required repository access. Return to the uploader and try again.', {
      status: 403,
      headers: { 'Set-Cookie': clearState, 'Cache-Control': 'no-store' },
    });
  }
  const user = await github('https://api.github.com/user', tokenResult.access_token);
  if (user.login?.toLowerCase() !== OWNER) {
    return new Response(`Sign in with the GitHub account "${OWNER}".`, {
      status: 403,
      headers: { 'Set-Cookie': clearState, 'Cache-Control': 'no-store' },
    });
  }
  const repository = await github(API, tokenResult.access_token);
  if (!repository.permissions?.push) {
    return new Response(`The GitHub account cannot write to ${OWNER}/${REPO}.`, {
      status: 403,
      headers: { 'Set-Cookie': clearState, 'Cache-Control': 'no-store' },
    });
  }
  const id = randomId();
  await env.UPLOADER_SESSIONS.put(`session:${id}`, JSON.stringify({
    token: tokenResult.access_token,
    login: user.login,
  }), { expirationTtl: SESSION_SECONDS });
  const headers = new Headers({
    Location: `https://${HOST}/upload.html`,
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', clearState);
  headers.append('Set-Cookie', setCookie('upload_session', id, '/upload-api', SESSION_SECONDS));
  return new Response(null, { status: 302, headers });
}

async function manifest(session) {
  const file = await github(`${API}/contents/content/photos.json?ref=${BRANCH}`, session.token);
  const binary = atob(file.content.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const value = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(value) || value.some((group) => !Array.isArray(group.photos))) {
    throw new Error('The gallery file has an unexpected format.');
  }
  return value;
}

function validPath(path) {
  return path === 'content/photos.json' || /^photos\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/.test(path);
}

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function commit(request, session) {
  const raw = await request.text();
  if (raw.length > MAX_REQUEST_BYTES) {
    return json({ error: 'The upload is too large. Commit fewer or smaller photos at a time.' }, 413);
  }
  const body = JSON.parse(raw);
  if (!body || typeof body.message !== 'string' || !Array.isArray(body.changes) || body.changes.length < 1 || body.changes.length > 2) {
    return json({ error: 'The commit request has an invalid shape.' }, 400);
  }
  const paths = new Set();
  let manifestChange;
  let totalBytes = 0;
  for (const change of body.changes) {
    if (!change || typeof change.path !== 'string' || !validPath(change.path) || paths.has(change.path)) {
      return json({ error: 'The commit contains an invalid or repeated file path.' }, 400);
    }
    paths.add(change.path);
    if (change.path === 'content/photos.json') manifestChange = change;
    if (change.delete === true) {
      if (change.path === 'content/photos.json' || Object.hasOwn(change, 'content')) {
        return json({ error: 'The requested deletion is not allowed.' }, 400);
      }
      continue;
    }
    if (typeof change.content !== 'string' || !change.content || change.content.length > MAX_CHANGE_BYTES || !/^[A-Za-z0-9+/]*={0,2}$/.test(change.content)) {
      return json({ error: 'A committed file is too large or has invalid content.' }, 400);
    }
    totalBytes += change.content.length;
  }
  if (!manifestChange || manifestChange.delete || totalBytes > MAX_REQUEST_BYTES) {
    return json({ error: 'The commit must include a valid gallery update and fit within the upload limit.' }, 400);
  }
  try {
    const parsedManifest = JSON.parse(decodeBase64(manifestChange.content));
    if (!Array.isArray(parsedManifest) || parsedManifest.some((group) => !Array.isArray(group.photos))) {
      return json({ error: 'The gallery update has an unexpected format.' }, 400);
    }
  } catch (error) {
    return json({ error: `The gallery update is invalid: ${error.message}` }, 400);
  }
  const ref = await github(`${API}/git/ref/heads/${BRANCH}`, session.token);
  const parent = await github(`${API}/git/commits/${ref.object.sha}`, session.token);
  const baseTree = await github(`${API}/git/trees/${parent.tree.sha}?recursive=1`, session.token);
  if (baseTree.truncated) return json({ error: 'The repository tree is too large to safely inspect.' }, 409);
  const existing = new Set(baseTree.tree.map((entry) => entry.path));
  for (const change of body.changes) {
    if (change.delete && !existing.has(change.path)) return json({ error: `${change.path} no longer exists.` }, 409);
    if (!change.delete && change.path !== 'content/photos.json' && existing.has(change.path)) {
      return json({ error: `${change.path} already exists. Choose a different title.` }, 409);
    }
  }
  const tree = [];
  for (const change of body.changes) {
    if (change.delete) {
      tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    const blob = await github(`${API}/git/blobs`, session.token, {
      method: 'POST',
      body: JSON.stringify({ content: change.content, encoding: 'base64' }),
    });
    tree.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const nextTree = await github(`${API}/git/trees`, session.token, {
    method: 'POST',
    body: JSON.stringify({ base_tree: parent.tree.sha, tree }),
  });
  const nextCommit = await github(`${API}/git/commits`, session.token, {
    method: 'POST',
    body: JSON.stringify({ message: body.message.slice(0, 100), tree: nextTree.sha, parents: [parent.sha] }),
  });
  await github(`${API}/git/refs/heads/${BRANCH}`, session.token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: nextCommit.sha, force: false }),
  });
  return json({ commit: nextCommit.sha });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== HOST) return new Response('Not found.', { status: 404 });
    if (!env.UPLOADER_SESSIONS) return new Response('Uploader sessions are not configured.', { status: 503 });
    if (request.method === 'GET' && url.pathname === '/upload-api/login') return startLogin(env);
    if (request.method === 'GET' && url.pathname === '/upload-api/callback') {
      try {
        return await finishLogin(request, env, url);
      } catch (error) {
        console.error('GitHub OAuth callback failed:', error instanceof Error ? error.message : 'unknown error');
        return new Response('GitHub sign-in failed. Return to the uploader and try again.', {
          status: 502,
          headers: { 'Set-Cookie': clearCookie('upload_oauth_state', '/upload-api/callback'), 'Cache-Control': 'no-store' },
        });
      }
    }
    const session = await getSession(request, env);
    if (!session) {
      return json({ error: 'Sign in with GitHub to continue.' }, 401, {
        'Set-Cookie': clearCookie('upload_session', '/upload-api'),
      });
    }
    if (request.method === 'GET' && url.pathname === '/upload-api/session') return json({ login: session.login });
    if (request.method === 'GET' && url.pathname === '/upload-api/manifest') {
      try {
        return json(await manifest(session));
      } catch (error) {
        return json({ error: error.message }, 502);
      }
    }
    if (request.method === 'POST' && url.pathname === '/upload-api/commit') {
      if (request.headers.get('Origin') !== `https://${HOST}`) {
        return json({ error: 'The request origin is not allowed.' }, 403);
      }
      try {
        return await commit(request, session);
      } catch (error) {
        return json({ error: error instanceof SyntaxError ? 'The commit request is not valid JSON.' : error.message }, error instanceof SyntaxError ? 400 : 502);
      }
    }
    if (request.method === 'POST' && url.pathname === '/upload-api/logout') {
      if (request.headers.get('Origin') !== `https://${HOST}`) {
        return json({ error: 'The request origin is not allowed.' }, 403);
      }
      await env.UPLOADER_SESSIONS.delete(`session:${session.id}`);
      return new Response(null, {
        status: 204,
        headers: { 'Set-Cookie': clearCookie('upload_session', '/upload-api'), 'Cache-Control': 'no-store' },
      });
    }
    return json({ error: 'Not found.' }, 404);
  },
};
