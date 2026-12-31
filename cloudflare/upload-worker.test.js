import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './upload-worker.js';

const HOST = 'www.stevenabrahams.com';
const STATE = 'a'.repeat(64);

function sessions(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    async get(key, type) {
      const value = values.get(key);
      return value && type === 'json' ? JSON.parse(value) : value || null;
    },
    async put(key, value) {
      values.set(key, value);
    },
    async delete(key) {
      values.delete(key);
    },
  };
}

test('requires a valid server-side session for uploader API routes', async () => {
  const env = { UPLOADER_SESSIONS: sessions() };
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/manifest`), env);
  assert.equal(response.status, 401);
  assert.match(response.headers.get('set-cookie'), /^upload_session=/);
});

test('starts a GitHub OAuth authorization without exposing credentials', async () => {
  const env = {
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'server-only-secret',
    UPLOADER_SESSIONS: sessions(),
  };
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/login`), env);
  const location = new URL(response.headers.get('location'));
  assert.equal(response.status, 302);
  assert.equal(location.origin, 'https://github.com');
  assert.equal(location.pathname, '/login/oauth/authorize');
  assert.equal(location.searchParams.get('scope'), 'public_repo');
  assert.equal(location.searchParams.get('redirect_uri'), `https://${HOST}/upload-api/callback`);
  assert.doesNotMatch(response.headers.get('location'), /server-only-secret/);
  assert.match(response.headers.get('set-cookie'), /^upload_oauth_state=/);
});

test('finishes OAuth only for the expected account and creates a server session', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/login/oauth/access_token')) {
      return Response.json({ access_token: 'oauth-access-grant', scope: 'repo, public_repo' });
    }
    if (url === 'https://api.github.com/user') {
      assert.equal(init.headers['User-Agent'], 'portfolio-uploader');
      return Response.json({ login: 'steven-abrahams' });
    }
    if (url === 'https://api.github.com/repos/steven-abrahams/professional-and-personal-web') {
      return Response.json({ permissions: { push: true } });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  const store = sessions();
  const env = { GITHUB_CLIENT_ID: 'client-id', GITHUB_CLIENT_SECRET: 'server-only-secret', UPLOADER_SESSIONS: store };
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/callback?code=temporary&state=${STATE}`, {
    headers: { Cookie: `upload_oauth_state=${STATE}` },
  }), env);
  const setCookies = response.headers.getSetCookie();
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), `https://${HOST}/upload.html`);
  assert.equal(setCookies.length, 2);
  assert.equal([...store.values.values()].some((value) => value.includes('oauth-access-grant')), true);
  const sessionCookie = setCookies.find((value) => value.startsWith('upload_session='));
  assert.ok(sessionCookie);
  assert.match(sessionCookie, /HttpOnly/);
  const sessionId = sessionCookie.split(';')[0].split('=')[1];
  const sessionResponse = await worker.fetch(new Request(`https://${HOST}/upload-api/session`, {
    headers: { Cookie: `upload_session=${sessionId}` },
  }), env);
  assert.deepEqual(await sessionResponse.json(), { login: 'steven-abrahams' });
});

test('rejects write requests from a different origin', async () => {
  const id = 'b'.repeat(64);
  const env = { UPLOADER_SESSIONS: sessions({ [`session:${id}`]: JSON.stringify({ token: 'grant', login: 'steven-abrahams' }) }) };
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/commit`, {
    method: 'POST',
    headers: { Cookie: `upload_session=${id}`, Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
    body: '{}',
  }), env);
  assert.equal(response.status, 403);
});

test('rejects commits outside the gallery paths', async () => {
  const id = 'd'.repeat(64);
  const env = { UPLOADER_SESSIONS: sessions({ [`session:${id}`]: JSON.stringify({ token: 'grant', login: 'steven-abrahams' }) }) };
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/commit`, {
    method: 'POST',
    headers: { Cookie: `upload_session=${id}`, Origin: `https://${HOST}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Unexpected file',
      changes: [
        { path: 'README.md', content: btoa('not allowed') },
        { path: 'content/photos.json', content: btoa('[]') },
      ],
    }),
  }), env);
  assert.equal(response.status, 400);
});

test('commits only gallery files and the manifest through the GitHub tree API', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: 'parent' } });
    if (url.endsWith('/git/commits/parent')) return Response.json({ tree: { sha: 'base-tree' } });
    if (url.endsWith('/git/trees/base-tree?recursive=1')) return Response.json({ tree: [] });
    if (url.endsWith('/git/blobs')) return Response.json({ sha: `blob-${requests.length}` });
    if (url.endsWith('/git/trees')) return Response.json({ sha: 'next-tree' });
    if (url.endsWith('/git/commits')) return Response.json({ sha: 'next-commit' });
    if (url.endsWith('/git/refs/heads/main')) return Response.json({ ref: 'refs/heads/main' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const id = 'c'.repeat(64);
  const env = { UPLOADER_SESSIONS: sessions({ [`session:${id}`]: JSON.stringify({ token: 'grant', login: 'steven-abrahams' }) }) };
  const manifest = btoa(JSON.stringify([{ title: 'Favorites', photos: [{ file: 'new-photo.jpg', alt: 'Photo' }] }]));
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/commit`, {
    method: 'POST',
    headers: { Cookie: `upload_session=${id}`, Origin: `https://${HOST}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Add portfolio photo',
      changes: [
        { path: 'photos/new-photo.jpg', content: 'AA==' },
        { path: 'content/photos.json', content: manifest },
      ],
    }),
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).commit, 'next-commit');
  assert.equal(requests.filter(({ url }) => url.endsWith('/git/blobs')).length, 2);
  assert.equal(requests.at(-1).init.method, 'PATCH');
});

test('commits catalog-only metadata changes through the GitHub tree API', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: 'parent' } });
    if (url.endsWith('/git/commits/parent')) return Response.json({ tree: { sha: 'base-tree' } });
    if (url.endsWith('/git/trees/base-tree?recursive=1')) return Response.json({ tree: [] });
    if (url.endsWith('/git/blobs')) return Response.json({ sha: 'manifest-blob' });
    if (url.endsWith('/git/trees')) return Response.json({ sha: 'next-tree' });
    if (url.endsWith('/git/commits')) return Response.json({ sha: 'next-commit' });
    if (url.endsWith('/git/refs/heads/main')) return Response.json({ ref: 'refs/heads/main' });
    throw new Error(`Unexpected request: ${url}`);
  };
  const id = 'e'.repeat(64);
  const env = { UPLOADER_SESSIONS: sessions({ [`session:${id}`]: JSON.stringify({ token: 'grant', login: 'steven-abrahams' }) }) };
  const manifest = btoa(JSON.stringify([{ title: 'Favorites', photos: [{ file: 'existing-photo.jpg', title: 'New caption', alt: 'Photo' }] }]));
  const response = await worker.fetch(new Request(`https://${HOST}/upload-api/commit`, {
    method: 'POST',
    headers: { Cookie: `upload_session=${id}`, Origin: `https://${HOST}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Update portfolio photo details',
      changes: [{ path: 'content/photos.json', content: manifest }],
    }),
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).commit, 'next-commit');
  assert.equal(requests.filter(({ url }) => url.endsWith('/git/blobs')).length, 1);
  const treeRequest = requests.find(({ url }) => url.endsWith('/git/trees'));
  assert.deepEqual(JSON.parse(treeRequest.init.body).tree.map(({ path }) => path), ['content/photos.json']);
});
