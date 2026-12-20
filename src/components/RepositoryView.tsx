import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Folder,
  FolderPlus,
  GitBranch,
  LogOut,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import type { GeneratedFile } from '../ml/types';

interface AuthStatus {
  connected: boolean;
  configured: boolean;
  callbackUrl: string;
  user: {
    login: string;
    name: string | null;
    avatarUrl: string;
    htmlUrl: string;
  } | null;
}

interface RepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  description: string | null;
  updatedAt: string;
  htmlUrl: string;
  isFoldMatch: boolean;
}

interface TreeEntry {
  path: string;
  type: 'blob' | 'tree';
  size: number;
}

interface RepoMeta {
  fullName: string;
  defaultBranch: string;
  branch: string;
  isPrivate: boolean;
  description: string | null;
  htmlUrl: string;
}

interface RepositoryViewProps {
  targetFolder: string;
  onChangeTargetFolder: (folder: string) => void;
  generatedFiles: GeneratedFile[];
  modelName: string;
  parameterCount: number;
  step: number;
  onAuthChanged: (connected: boolean, login: string | null) => void;
}

export function RepositoryView({
  targetFolder,
  onChangeTargetFolder,
  generatedFiles,
  modelName,
  parameterCount,
  step,
  onAuthChanged,
}: RepositoryViewProps) {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');

  const [manualSlug, setManualSlug] = useState('');
  const [selectedRepo, setSelectedRepo] = useState<RepoMeta | null>(null);
  const [treeEntries, setTreeEntries] = useState<TreeEntry[]>([]);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const [previewExistingPath, setPreviewExistingPath] = useState<string | null>(null);
  const [previewExistingContent, setPreviewExistingContent] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const [selectedGenPath, setSelectedGenPath] = useState<string>(generatedFiles[0]?.path ?? '');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const [targetBranch, setTargetBranch] = useState('fold-new-model');
  const [commitMessage, setCommitMessage] = useState(`Add ${modelName} built from scratch in ${targetFolder}`);
  const [pushing, setPushing] = useState(false);
  const [pushResult, setPushResult] = useState<{ commitSha: string; commitUrl: string; branch: string; filesCommitted: number } | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!generatedFiles.some((f) => f.path === selectedGenPath)) {
      setSelectedGenPath(generatedFiles[0]?.path ?? '');
    }
  }, [generatedFiles, selectedGenPath]);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true);
    try {
      const res = await fetch('/api/github/repos', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as { repos: RepoItem[] };
      setRepos(data.repos || []);
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatus;
      setAuth(data);
      onAuthChanged(data.connected, data.user?.login ?? null);
      if (data.connected) {
        await loadRepos();
      } else {
        setRepos([]);
      }
    } catch {
      setAuthError('Unable to check GitHub connection status.');
    }
  }, [loadRepos, onAuthChanged]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(null);
        void refreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setAuthError(event.data.error || 'GitHub authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [refreshAuth]);

  const handleConnect = async () => {
    setAuthError(null);
    setConnecting(true);
    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const payload = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !payload.url) {
        throw new Error(payload.error || 'GitHub OAuth is not configured yet.');
      }

      const popup = window.open(payload.url, 'oauth_popup', 'width=640,height=720');
      if (!popup) {
        setConnecting(false);
        setAuthError('Please allow popups for this site to connect GitHub.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await refreshAuth();
      }, 500);
    } catch (err) {
      setConnecting(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start GitHub OAuth flow.');
    }
  };

  const handleDisconnect = async () => {
    setAuthError(null);
    const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    if (res.ok) {
      await refreshAuth();
      setPushResult(null);
    }
  };

  const loadRepoTree = async (owner: string, repo: string, ref?: string) => {
    setTreeLoading(true);
    setTreeError(null);
    setPreviewExistingPath(null);
    setPreviewExistingContent('');
    setPushResult(null);
    setPushError(null);
    try {
      const q = new URLSearchParams({ owner, repo });
      if (ref) q.set('ref', ref);
      const res = await fetch(`/api/github/tree?${q.toString()}`, { credentials: 'include' });
      const data = (await res.json()) as { repo?: RepoMeta; entries?: TreeEntry[]; error?: string };
      if (!res.ok || !data.repo) {
        throw new Error(data.error || 'Could not load repository tree.');
      }
      setSelectedRepo(data.repo);
      setTreeEntries(data.entries || []);
      setTargetBranch('fold-new-model');
    } catch (err) {
      setTreeError(err instanceof Error ? err.message : 'Failed to inspect repository.');
      setSelectedRepo(null);
      setTreeEntries([]);
    } finally {
      setTreeLoading(false);
    }
  };

  const handleLoadManualRepo = async () => {
    const cleaned = manualSlug.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
    const parts = cleaned.split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setTreeError('Enter a repository as owner/repo (for example: your-name/fold-ai).');
      return;
    }
    await loadRepoTree(parts[0], parts[1]);
  };

  const handlePreviewExistingFile = async (filePath: string) => {
    if (!selectedRepo) return;
    const [owner, repo] = selectedRepo.fullName.split('/');
    setPreviewExistingPath(filePath);
    setPreviewLoading(true);
    try {
      const q = new URLSearchParams({ owner, repo, path: filePath, ref: selectedRepo.branch });
      const res = await fetch(`/api/github/file?${q.toString()}`, { credentials: 'include' });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Unable to read file');
      setPreviewExistingContent(data.content ?? '');
    } catch (err) {
      setPreviewExistingContent(err instanceof Error ? err.message : 'Failed to load file preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePush = async () => {
    if (!selectedRepo) return;
    const [owner, repo] = selectedRepo.fullName.split('/');
    setPushing(true);
    setPushError(null);
    setPushResult(null);
    try {
      const res = await fetch('/api/github/push', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner,
          repo,
          baseBranch: selectedRepo.defaultBranch,
          targetBranch: targetBranch.trim() || selectedRepo.defaultBranch,
          commitMessage: commitMessage.trim() || `Add ${modelName} built from scratch`,
          files: generatedFiles.map((f) => ({ path: f.path, content: f.content })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        commitSha?: string;
        commitUrl?: string;
        branch?: string;
        filesCommitted?: number;
        error?: string;
      };
      if (!res.ok || !data.commitSha || !data.commitUrl) {
        throw new Error(data.error || 'Failed to push model files.');
      }
      setPushResult({
        commitSha: data.commitSha,
        commitUrl: data.commitUrl,
        branch: data.branch || targetBranch,
        filesCommitted: data.filesCommitted || generatedFiles.length,
      });
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Push failed.');
    } finally {
      setPushing(false);
    }
  };

  const handleCopyFile = async (file: GeneratedFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath(null), 1500);
    } catch {
      // Clipboard unavailable in some restricted frames
    }
  };

  const handleDownloadFile = (file: GeneratedFile) => {
    const filename = file.path.split('/').pop() || 'file.txt';
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)),
    );
  }, [repos, repoSearch]);

  const activeGenFile = generatedFiles.find((f) => f.path === selectedGenPath) ?? generatedFiles[0];
  const displayCallbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : auth?.callbackUrl || '/auth/callback';
  const topLevelExisting = treeEntries.filter((e) => !e.path.includes('/')).slice(0, 18);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Repository & Export</h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect your Fold AI repository and commit the new model into its own directory without modifying existing files.
          </p>
        </div>

        {auth?.connected && auth.user ? (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <img
                src={auth.user.avatarUrl}
                alt={`${auth.user.login} avatar`}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full border border-slate-200"
              />
              <span className="font-medium">{auth.user.login}</span>
            </div>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Disconnect
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleConnect}
            disabled={connecting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 005.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 014 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            {connecting ? 'Connecting…' : 'Connect GitHub'}
          </button>
        )}
      </div>

      {authError && (
        <div role="alert" className="p-3.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
          {authError}
        </div>
      )}

      {/* OAuth Setup Notice when env vars are not yet configured */}
      {auth && !auth.configured && !auth.connected && (
        <div className="border border-slate-200 rounded-lg bg-slate-50/80 p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">GitHub OAuth Setup Required for Private Repos & Direct Push</h2>
              <p className="text-xs text-slate-600 mt-1">
                Create a GitHub OAuth App, register the callback URL below, and set <code className="font-mono text-slate-900">GITHUB_CLIENT_ID</code> and <code className="font-mono text-slate-900">GITHUB_CLIENT_SECRET</code> in Settings → Secrets. You can still inspect any public repository or download the generated model files immediately.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-slate-500">Callback URL:</span>
            <code className="px-2 py-1 bg-white border border-slate-200 rounded text-slate-800">
              {displayCallbackUrl}
            </code>
          </div>
        </div>
      )}

      {/* Android APK Auto-Build Info */}
      <div className="border border-slate-200 rounded-lg bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Offline Android APK Build Included</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Syncing to GitHub runs <code className="font-mono text-slate-900">.github/workflows/build-android-apk.yml</code>, bundling this web app and the pre-trained <code className="font-mono text-slate-900">Fold Core 1M</code> binary weights (<code className="font-mono text-slate-900">models/fold-core-1m.bin</code>, {parameterCount.toLocaleString()} params) directly inside <code className="font-mono text-slate-900">Fold-AI-Studio-Offline.apk</code> so it trains and chats 100% offline.
          </p>
        </div>
      </div>

      {/* Repository Browser + Existing Tree */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          {/* Manual Public/Authorized Lookup */}
          <div className="border border-slate-200 rounded-lg bg-white p-4 space-y-3">
            <label htmlFor="repo-manual-slug" className="block text-xs font-semibold text-slate-900">
              Inspect Repository by Name
            </label>
            <div className="flex items-center gap-2">
              <input
                id="repo-manual-slug"
                type="text"
                value={manualSlug}
                onChange={(e) => setManualSlug(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLoadManualRepo();
                }}
                placeholder="owner/fold-ai"
                className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => void handleLoadManualRepo()}
                disabled={treeLoading}
                className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {treeLoading ? 'Loading…' : 'Load Tree'}
              </button>
            </div>
            {treeError && <p className="text-xs text-red-700">{treeError}</p>}
          </div>

          {/* Authenticated Repo List */}
          {auth?.connected && (
            <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-900">Your GitHub Repositories</h2>
                <button
                  type="button"
                  onClick={() => void loadRepos()}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                  aria-label="Refresh repositories"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <div className="p-3 border-b border-slate-100">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" aria-hidden="true" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Filter repositories…"
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md"
                  />
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {filteredRepos.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">No repositories matched.</p>
                ) : (
                  filteredRepos.map((repo) => {
                    const active = selectedRepo?.fullName === repo.fullName;
                    return (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() => void loadRepoTree(repo.owner, repo.name, repo.defaultBranch)}
                        className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer ${
                          active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-medium text-slate-900 truncate">
                            {repo.fullName}
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {repo.isFoldMatch ? 'Fold match · ' : ''}
                            {repo.isPrivate ? 'Private' : 'Public'}
                          </span>
                        </div>
                        {repo.description && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{repo.description}</p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Side-by-side placement preview */}
          <div className="border border-slate-200 rounded-lg bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-900">Placement Alongside Existing Files</h2>
              <span className="text-[11px] font-mono text-slate-500">
                {selectedRepo ? selectedRepo.branch : 'root'}
              </span>
            </div>

            <div className="space-y-1 font-mono text-xs">
              {topLevelExisting.length === 0 && !selectedRepo && (
                <p className="text-slate-400 py-2">Load a repository above to preview existing files side-by-side.</p>
              )}
              {topLevelExisting.map((entry) => (
                <button
                  key={entry.path}
                  type="button"
                  disabled={entry.type !== 'blob'}
                  onClick={() => entry.type === 'blob' && void handlePreviewExistingFile(entry.path)}
                  className={`w-full flex items-center gap-2 px-2 py-1 rounded text-left transition-colors ${
                    entry.type === 'blob' ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                  } ${previewExistingPath === entry.path ? 'bg-slate-100 text-slate-900 font-medium' : 'text-slate-600'}`}
                >
                  {entry.type === 'tree' ? (
                    <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{entry.path}</span>
                  <span className="ml-auto text-[10px] text-slate-400 shrink-0">existing</span>
                </button>
              ))}

              {(() => {
                const prefix = `${targetFolder.replace(/\/+$/, '')}/`;
                const modelFiles = generatedFiles.filter((f) => f.path.startsWith(prefix));
                const buildFiles = generatedFiles.filter((f) => !f.path.startsWith(prefix));
                return (
                  <>
                    <div className="pt-2 mt-2 border-t border-slate-100">
                      <div className="flex items-center gap-2 px-2 py-1 text-blue-700 font-medium">
                        <FolderPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{targetFolder}/</span>
                        <span className="ml-auto text-[10px] text-blue-600 shrink-0">new ({modelFiles.length} files)</span>
                      </div>
                      <div className="pl-5 space-y-0.5 mt-1">
                        {modelFiles.map((file) => (
                          <div key={file.path} className="text-[11px] text-slate-700 truncate">
                            {file.path.slice(prefix.length)}
                          </div>
                        ))}
                      </div>
                    </div>
                    {buildFiles.length > 0 && (
                      <div className="pt-2 mt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2 px-2 py-1 text-slate-800 font-medium">
                          <FileCode2 className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                          <span className="truncate">Added from Chat</span>
                          <span className="ml-auto text-[10px] text-blue-600 shrink-0">{buildFiles.length} queued</span>
                        </div>
                        <div className="pl-5 space-y-0.5 mt-1">
                          {buildFiles.map((file) => (
                            <div key={file.path} className="text-[11px] text-slate-700 truncate" title={file.path}>
                              {file.path}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Right: Existing File Preview + Push Form + Generated Bundle Viewer */}
        <div className="lg:col-span-7 space-y-6">
          {previewExistingPath && (
            <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                <span className="text-xs font-mono font-medium text-slate-900 truncate">
                  {selectedRepo?.fullName} / {previewExistingPath}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewExistingPath(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <pre className="p-4 text-[11px] font-mono text-slate-700 overflow-x-auto max-h-56 leading-relaxed">
                {previewLoading ? 'Loading file content…' : previewExistingContent}
              </pre>
            </div>
          )}

          {/* Commit & Push Form */}
          <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Commit New Model to Repository</h2>
              <span className="text-xs font-mono text-slate-500">
                Checkpoint step {step}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="push-folder" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Destination Directory
                </label>
                <input
                  id="push-folder"
                  type="text"
                  value={targetFolder}
                  onChange={(e) => onChangeTargetFolder(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label htmlFor="push-branch" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Target Branch
                </label>
                <div className="relative">
                  <GitBranch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" aria-hidden="true" />
                  <input
                    id="push-branch"
                    type="text"
                    value={targetBranch}
                    onChange={(e) => setTargetBranch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="push-message" className="block text-xs font-medium text-slate-700 mb-1.5">
                Commit Message
              </label>
              <input
                id="push-message"
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-md"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                {selectedRepo
                  ? `Target: ${selectedRepo.fullName} (base: ${selectedRepo.defaultBranch})`
                  : 'Select a repository to enable direct GitHub commits.'}
              </p>
              <button
                type="button"
                disabled={!auth?.connected || !selectedRepo || pushing}
                onClick={() => void handlePush()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {pushing ? 'Pushing…' : 'Push Model to GitHub'}
              </button>
            </div>

            {pushError && (
              <div role="alert" className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
                {pushError}
              </div>
            )}

            {pushResult && (
              <div className="p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex flex-wrap items-center justify-between gap-2">
                <span>
                  Committed {pushResult.filesCommitted} files to branch <code className="font-mono font-semibold">{pushResult.branch}</code> ({pushResult.commitSha.slice(0, 7)}).
                </span>
                <a
                  href={pushResult.commitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline"
                >
                  View Commit
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          {/* Generated Bundle Inspector */}
          <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
            <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/60 overflow-x-auto">
              <div className="flex flex-nowrap items-center gap-1 min-w-max" role="tablist" aria-label="Generated model files">
                {generatedFiles.map((file) => {
                  const short = file.path.split('/').pop() || file.path;
                  const active = activeGenFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedGenPath(file.path)}
                      className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-slate-900 border border-slate-200 font-medium shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeGenFile && (
              <>
                <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-medium text-slate-900 truncate">{activeGenFile.path}</p>
                    <p className="text-[11px] text-slate-500">{activeGenFile.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyFile(activeGenFile)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedPath === activeGenFile.path ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(activeGenFile)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Download
                    </button>
                  </div>
                </div>
                <pre
                  className={`p-4 text-[11px] font-mono text-slate-800 max-h-[380px] leading-relaxed bg-white ${
                    activeGenFile.language === 'markdown'
                      ? 'whitespace-pre-wrap break-words overflow-y-auto'
                      : 'overflow-auto'
                  }`}
                >
                  {activeGenFile.content.length > 24000
                    ? `${activeGenFile.content.slice(0, 24000)}\n\n… (preview truncated; full ${activeGenFile.content.length.toLocaleString()} bytes included in Download & GitHub Push)`
                    : activeGenFile.content}
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
