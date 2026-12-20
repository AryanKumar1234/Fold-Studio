const SAFE_SLUG_RE = /^[a-zA-Z0-9._-]{1,100}$/;
const SAFE_BRANCH_RE = /^[a-zA-Z0-9._\/-]{1,120}$/;

export function isValidRepoSegment(value: string | undefined): value is string {
  if (!value) return false;
  if (value === '.' || value === '..') return false;
  return SAFE_SLUG_RE.test(value);
}

export function isValidBranchName(value: string | undefined): value is string {
  if (!value) return false;
  if (value.startsWith('/') || value.endsWith('/') || value.includes('..') || value.includes('//')) {
    return false;
  }
  return SAFE_BRANCH_RE.test(value);
}

export function normalizeRepoFilePath(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\\/g, '/');
  if (trimmed.startsWith('/') || trimmed.includes('\0')) return null;
  const parts = trimmed.split('/');
  const clean: string[] = [];
  for (const part of parts) {
    if (!part || part === '.' || part === '..') return null;
    clean.push(part);
  }
  if (clean.length === 0) return null;
  return clean.join('/');
}
