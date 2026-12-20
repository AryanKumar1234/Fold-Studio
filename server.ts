import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import {
  isValidBranchName,
  isValidRepoSegment,
  normalizeRepoFilePath,
} from './server/githubSafety.ts';
import {
  normalizeSpecialty,
  streamAssistantReply,
  type ChatTurnInput,
} from './server/assistant.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'repo read:user';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function githubHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Fold-AI-Studio',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGithubJson<T>(
  apiPath: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const url = `${GITHUB_API_BASE}${apiPath}`;
  const resp = await fetch(url, {
    ...options,
    headers: {
      ...githubHeaders(token),
      ...(options.headers as Record<string, string> | undefined),
    },
  });
  const text = await resp.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  if (!resp.ok) {
    const msg =
      parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message: unknown }).message === 'string'
        ? (parsed as { message: string }).message
        : `GitHub API returned ${resp.status}`;
    return { ok: false, status: resp.status, data: null, error: msg };
  }
  return { ok: true, status: resp.status, data: parsed as T };
}

// 1. OAuth URL endpoint
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  if (!clientId) {
    res.status(400).json({
      error: 'GITHUB_CLIENT_ID is not configured in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: GITHUB_SCOPE,
    state,
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. Callback handler (with & without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env['GITHUB_CLIENT_ID'] || '',
        client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string; error_description?: string };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Token exchange failed'));
  }
});

// 3. Auth status (also returns non-sensitive configured flag & callback URL)
app.get('/api/auth/status', async (req, res) => {
  const configured = Boolean(process.env['GITHUB_CLIENT_ID'] && process.env['GITHUB_CLIENT_SECRET']);
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  const callbackUrl = getRedirectUri('/auth/callback');

  if (!token) {
    res.json({ connected: false, configured, callbackUrl, user: null });
    return;
  }

  const userRes = await fetchGithubJson<{
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
  }>('/user', {}, token);

  if (!userRes.ok || !userRes.data) {
    if (userRes.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    }
    res.json({ connected: false, configured, callbackUrl, user: null });
    return;
  }

  res.json({
    connected: true,
    configured,
    callbackUrl,
    user: {
      login: userRes.data.login,
      name: userRes.data.name,
      avatarUrl: userRes.data.avatar_url,
      htmlUrl: userRes.data.html_url,
    },
  });
});

// 4. Logout (Origin-checked CSRF defense)
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5. List authenticated user's repositories (highlighting Fold AI matches first)
app.get('/api/github/repos', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Connect GitHub to list your repositories.' });
    return;
  }

  const reposRes = await fetchGithubJson<
    Array<{
      id: number;
      name: string;
      full_name: string;
      owner: { login: string };
      private: boolean;
      default_branch: string;
      description: string | null;
      updated_at: string;
      html_url: string;
    }>
  >('/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member', {}, token);

  if (!reposRes.ok || !reposRes.data) {
    res.status(reposRes.status).json({ error: reposRes.error || 'Failed to fetch repositories' });
    return;
  }

  const mapped = reposRes.data.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    owner: r.owner.login,
    isPrivate: r.private,
    defaultBranch: r.default_branch,
    description: r.description,
    updatedAt: r.updated_at,
    htmlUrl: r.html_url,
    isFoldMatch: /fold/i.test(r.name) || /fold/i.test(r.description || ''),
  }));

  mapped.sort((a, b) => Number(b.isFoldMatch) - Number(a.isFoldMatch));
  res.json({ repos: mapped });
});

// 6. Fetch repository tree (supports authenticated session for private repos or public lookup)
app.get('/api/github/tree', async (req, res) => {
  const owner = typeof req.query['owner'] === 'string' ? req.query['owner'] : undefined;
  const repo = typeof req.query['repo'] === 'string' ? req.query['repo'] : undefined;
  const ref = typeof req.query['ref'] === 'string' ? req.query['ref'] : undefined;

  if (!isValidRepoSegment(owner) || !isValidRepoSegment(repo)) {
    res.status(400).json({ error: 'Invalid owner or repository name.' });
    return;
  }
  if (ref && !isValidBranchName(ref)) {
    res.status(400).json({ error: 'Invalid branch or ref name.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);

  const repoMeta = await fetchGithubJson<{
    full_name: string;
    default_branch: string;
    private: boolean;
    description: string | null;
    html_url: string;
  }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {}, token);

  if (!repoMeta.ok || !repoMeta.data) {
    res.status(repoMeta.status).json({ error: repoMeta.error || 'Repository not found.' });
    return;
  }

  const targetRef = ref || repoMeta.data.default_branch || 'main';
  const treeRes = await fetchGithubJson<{
    truncated: boolean;
    tree: Array<{ path: string; type: 'blob' | 'tree'; size?: number; sha: string }>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(targetRef)}?recursive=1`,
    {},
    token,
  );

  if (!treeRes.ok || !treeRes.data) {
    res.status(treeRes.status).json({ error: treeRes.error || 'Failed to read repository tree.' });
    return;
  }

  res.json({
    repo: {
      fullName: repoMeta.data.full_name,
      defaultBranch: repoMeta.data.default_branch,
      branch: targetRef,
      isPrivate: repoMeta.data.private,
      description: repoMeta.data.description,
      htmlUrl: repoMeta.data.html_url,
    },
    truncated: treeRes.data.truncated,
    entries: treeRes.data.tree.slice(0, 400).map((e) => ({
      path: e.path,
      type: e.type,
      size: e.size ?? 0,
    })),
  });
});

// 7. Read a single file from the connected or public repository
app.get('/api/github/file', async (req, res) => {
  const owner = typeof req.query['owner'] === 'string' ? req.query['owner'] : undefined;
  const repo = typeof req.query['repo'] === 'string' ? req.query['repo'] : undefined;
  const rawPath = typeof req.query['path'] === 'string' ? req.query['path'] : undefined;
  const ref = typeof req.query['ref'] === 'string' ? req.query['ref'] : undefined;

  if (!isValidRepoSegment(owner) || !isValidRepoSegment(repo)) {
    res.status(400).json({ error: 'Invalid owner or repository name.' });
    return;
  }
  const safePath = rawPath ? normalizeRepoFilePath(rawPath) : null;
  if (!safePath) {
    res.status(400).json({ error: 'Invalid file path.' });
    return;
  }
  if (ref && !isValidBranchName(ref)) {
    res.status(400).json({ error: 'Invalid branch name.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : '';
  const encodedPath = safePath.split('/').map(encodeURIComponent).join('/');

  const fileRes = await fetchGithubJson<{
    path: string;
    size: number;
    encoding?: string;
    content?: string;
    html_url?: string;
  }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`, {}, token);

  if (!fileRes.ok || !fileRes.data) {
    res.status(fileRes.status).json({ error: fileRes.error || 'Failed to read file.' });
    return;
  }

  if (fileRes.data.size > 250_000) {
    res.json({
      path: fileRes.data.path,
      size: fileRes.data.size,
      truncated: true,
      content: 'File exceeds 250 KB preview limit.',
      htmlUrl: fileRes.data.html_url || null,
    });
    return;
  }

  const decoded =
    fileRes.data.encoding === 'base64' && fileRes.data.content
      ? Buffer.from(fileRes.data.content.replace(/\n/g, ''), 'base64').toString('utf8')
      : fileRes.data.content || '';

  res.json({
    path: fileRes.data.path,
    size: fileRes.data.size,
    truncated: false,
    content: decoded,
    htmlUrl: fileRes.data.html_url || null,
  });
});

// 8. Commit & push newly built model files alongside existing repo files
app.post('/api/github/push', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Connect GitHub before pushing files.' });
    return;
  }

  const body = req.body as {
    owner?: string;
    repo?: string;
    baseBranch?: string;
    targetBranch?: string;
    commitMessage?: string;
    files?: Array<{ path?: string; content?: string }>;
  };

  if (!isValidRepoSegment(body.owner) || !isValidRepoSegment(body.repo)) {
    res.status(400).json({ error: 'Invalid owner or repository name.' });
    return;
  }
  const baseBranch = body.baseBranch || 'main';
  const targetBranch = body.targetBranch || baseBranch;
  if (!isValidBranchName(baseBranch) || !isValidBranchName(targetBranch)) {
    res.status(400).json({ error: 'Invalid branch name.' });
    return;
  }

  const rawFiles = Array.isArray(body.files) ? body.files : [];
  if (rawFiles.length === 0 || rawFiles.length > 20) {
    res.status(400).json({ error: 'Provide between 1 and 20 files to commit.' });
    return;
  }

  const validatedFiles: Array<{ path: string; content: string }> = [];
  let totalBytes = 0;
  for (const f of rawFiles) {
    const cleanPath = typeof f.path === 'string' ? normalizeRepoFilePath(f.path) : null;
    if (!cleanPath || typeof f.content !== 'string') {
      res.status(400).json({ error: 'One or more files have an invalid path or content.' });
      return;
    }
    totalBytes += Buffer.byteLength(f.content, 'utf8');
    if (totalBytes > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Total bundle size exceeds 10 MB limit.' });
      return;
    }
    validatedFiles.push({ path: cleanPath, content: f.content });
  }

  const message =
    typeof body.commitMessage === 'string' && body.commitMessage.trim().length > 0
      ? body.commitMessage.trim().slice(0, 200)
      : 'Add new Fold AI model built from scratch';

  const ownerEnc = encodeURIComponent(body.owner);
  const repoEnc = encodeURIComponent(body.repo);

  // Read base branch commit & tree SHA
  const refRes = await fetchGithubJson<{ object: { sha: string } }>(
    `/repos/${ownerEnc}/${repoEnc}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    {},
    token,
  );
  if (!refRes.ok || !refRes.data) {
    res.status(refRes.status).json({ error: refRes.error || `Base branch "${baseBranch}" not found.` });
    return;
  }
  const baseCommitSha = refRes.data.object.sha;

  const commitMeta = await fetchGithubJson<{ tree: { sha: string } }>(
    `/repos/${ownerEnc}/${repoEnc}/git/commits/${baseCommitSha}`,
    {},
    token,
  );
  if (!commitMeta.ok || !commitMeta.data) {
    res.status(commitMeta.status).json({ error: commitMeta.error || 'Failed to read base commit.' });
    return;
  }
  const baseTreeSha = commitMeta.data.tree.sha;

  // Create blobs for each new file (leaving all existing repository files intact)
  const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
  for (const file of validatedFiles) {
    const blobRes = await fetchGithubJson<{ sha: string }>(
      `/repos/${ownerEnc}/${repoEnc}/git/blobs`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: file.content, encoding: 'utf-8' }),
      },
      token,
    );
    if (!blobRes.ok || !blobRes.data) {
      res.status(blobRes.status).json({ error: blobRes.error || `Failed to upload ${file.path}` });
      return;
    }
    treeItems.push({ path: file.path, mode: '100644', type: 'blob', sha: blobRes.data.sha });
  }

  // Create new tree layering new files alongside existing repo tree
  const newTreeRes = await fetchGithubJson<{ sha: string }>(
    `/repos/${ownerEnc}/${repoEnc}/git/trees`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems }),
    },
    token,
  );
  if (!newTreeRes.ok || !newTreeRes.data) {
    res.status(newTreeRes.status).json({ error: newTreeRes.error || 'Failed to create repository tree.' });
    return;
  }

  // Create commit
  const newCommitRes = await fetchGithubJson<{ sha: string; html_url: string }>(
    `/repos/${ownerEnc}/${repoEnc}/git/commits`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        tree: newTreeRes.data.sha,
        parents: [baseCommitSha],
      }),
    },
    token,
  );
  if (!newCommitRes.ok || !newCommitRes.data) {
    res.status(newCommitRes.status).json({ error: newCommitRes.error || 'Failed to create commit.' });
    return;
  }

  // Update existing branch or create new target branch
  if (targetBranch === baseBranch) {
    const updateRes = await fetchGithubJson<{ ref: string }>(
      `/repos/${ownerEnc}/${repoEnc}/git/refs/heads/${encodeURIComponent(targetBranch)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sha: newCommitRes.data.sha, force: false }),
      },
      token,
    );
    if (!updateRes.ok) {
      res.status(updateRes.status).json({ error: updateRes.error || 'Failed to advance branch ref.' });
      return;
    }
  } else {
    const createRefRes = await fetchGithubJson<{ ref: string }>(
      `/repos/${ownerEnc}/${repoEnc}/git/refs`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref: `refs/heads/${targetBranch}`,
          sha: newCommitRes.data.sha,
        }),
      },
      token,
    );
    if (!createRefRes.ok) {
      // If branch already exists, fast-forward it safely
      const patchRes = await fetchGithubJson<{ ref: string }>(
        `/repos/${ownerEnc}/${repoEnc}/git/refs/heads/${encodeURIComponent(targetBranch)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sha: newCommitRes.data.sha, force: false }),
        },
        token,
      );
      if (!patchRes.ok) {
        res.status(createRefRes.status).json({ error: createRefRes.error || 'Failed to create or update branch.' });
        return;
      }
    }
  }

  res.json({
    ok: true,
    commitSha: newCommitRes.data.sha,
    commitUrl: newCommitRes.data.html_url,
    branch: targetBranch,
    filesCommitted: validatedFiles.length,
  });
});

// 9. Fold Assistant streaming chat endpoint (server-side Gemini API via Interactions API)
app.post('/api/assistant/chat', async (req, res) => {
  const body = req.body as { messages?: ChatTurnInput[]; specialty?: unknown };
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const specialty = normalizeSpecialty(body?.specialty);

  if (messages.length === 0) {
    res.status(400).json({ error: 'Provide at least one message.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    for await (const delta of streamAssistantReply(messages, specialty)) {
      sendEvent({ type: 'delta', text: delta });
    }
    sendEvent({ type: 'done' });
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Assistant request failed.';
    console.error('Assistant chat error:', message);
    sendEvent({ type: 'error', error: message });
    res.end();
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const httpServer = http.createServer(app);
  if (process.env['NODE_ENV'] !== 'production') {
    const hmrDisabled = process.env['DISABLE_HMR'] === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      // Intercept /@vite/client in HMR-disabled preview environments so Vite 8's
      // injected client script does not open a doomed WebSocket to port 24678.
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(
          'export function createHotContext() { return { accept(){}, acceptExports(){}, dispose(){}, prune(){}, invalidate(){}, on(){}, off(){}, send(){}, data: {} }; }\n' +
          'export function injectQuery(url) { return url; }\n' +
          'export function removeStyle(id) { const el = document.querySelector(`style[data-vite-dev-id="${id}"]`); if (el) el.remove(); }\n' +
          'export function updateStyle(id, content) { let el = document.querySelector(`style[data-vite-dev-id="${id}"]`); if (!el) { el = document.createElement("style"); el.setAttribute("data-vite-dev-id", id); document.head.appendChild(el); } el.textContent = content; }\n' +
          'export class ErrorOverlay {}\n'
        );
      });
    }
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Fold AI Studio listening on http://0.0.0.0:${port}`);
  });
}

startServer();
