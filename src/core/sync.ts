import fs from 'fs/promises';
import path from 'path';
import ignore, { Ignore } from 'ignore';
import { getClaudeDir, getRepoDir, getIgnorePath, normalizePath } from '../utils/path';
import { sanitizeForPush, smartMergeForPull } from './sanitize';

export type ProgressCallback = (current: number, total: number, file: string) => void;

const DEFAULT_IGNORE = `projects/
*.log
statsig/
`;

async function ensureIgnoreFile(): Promise<void> {
  const ignorePath = getIgnorePath();
  try {
    await fs.access(ignorePath);
  } catch {
    await fs.mkdir(path.dirname(ignorePath), { recursive: true });
    await fs.writeFile(ignorePath, DEFAULT_IGNORE, 'utf-8');
  }
}

export async function loadIgnoreRules(): Promise<Ignore> {
  await ensureIgnoreFile();
  const ig = ignore();
  try {
    const content = await fs.readFile(getIgnorePath(), 'utf-8');
    ig.add(content);
  } catch {
    ig.add(DEFAULT_IGNORE);
  }
  ig.add('.cc-sync-ignore');
  return ig;
}

async function walkDir(dir: string, base: string = dir): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = normalizePath(path.relative(base, full));
    if (entry.isDirectory()) {
      files.push(rel + '/');
      files.push(...(await walkDir(full, base)));
    } else {
      files.push(rel);
    }
  }
  return files;
}

export async function scanClaudeDir(): Promise<string[]> {
  const claudeDir = getClaudeDir();
  try {
    await fs.access(claudeDir);
  } catch {
    return [];
  }

  const ig = await loadIgnoreRules();
  const allFiles = await walkDir(claudeDir);
  const files = allFiles.filter((f) => !f.endsWith('/'));
  return ig.filter(files);
}

export async function copyToRepo(files: string[], onProgress?: ProgressCallback): Promise<number> {
  const claudeDir = getClaudeDir();
  const repoDir = getRepoDir();
  let count = 0;
  const total = files.length;

  const repoEntries = await walkDir(repoDir);
  for (const rel of repoEntries.filter((f) => !f.endsWith('/') && !f.startsWith('.git'))) {
    const repoFile = path.join(repoDir, rel);
    try {
      await fs.rm(repoFile);
    } catch { /* skip */ }
  }

  for (const rel of files) {
    const src = path.join(claudeDir, rel);
    const dest = path.join(repoDir, rel);
    await fs.mkdir(path.dirname(dest), { recursive: true });

    if (rel.endsWith('.json')) {
      try {
        const data = JSON.parse(await fs.readFile(src, 'utf-8'));
        const sanitized = sanitizeForPush(data);
        await fs.writeFile(dest, JSON.stringify(sanitized, null, 2), 'utf-8');
        count++;
        onProgress?.(count, total, rel);
        continue;
      } catch {
        // not valid JSON, copy as-is
      }
    }
    await fs.copyFile(src, dest);
    count++;
    onProgress?.(count, total, rel);
  }
  return count;
}

export async function copyFromRepo(onProgress?: ProgressCallback): Promise<number> {
  const claudeDir = getClaudeDir();
  const repoDir = getRepoDir();
  let count = 0;

  const ig = await loadIgnoreRules();
  const repoFiles = (await walkDir(repoDir))
    .filter((f) => !f.endsWith('/') && !f.startsWith('.git'));
  const total = repoFiles.length;

  for (const rel of repoFiles) {
    const src = path.join(repoDir, rel);
    const dest = path.join(claudeDir, rel);
    await fs.mkdir(path.dirname(dest), { recursive: true });

    if (rel.endsWith('.json')) {
      try {
        const remoteData = JSON.parse(await fs.readFile(src, 'utf-8'));
        let localData = null;
        try {
          localData = JSON.parse(await fs.readFile(dest, 'utf-8'));
        } catch { /* no local file */ }

        const merged = localData ? smartMergeForPull(remoteData, localData) : remoteData;
        await fs.writeFile(dest, JSON.stringify(merged, null, 2), 'utf-8');
        count++;
        onProgress?.(count, total, rel);
        continue;
      } catch {
        // not valid JSON, copy as-is
      }
    }
    await fs.copyFile(src, dest);
    count++;
    onProgress?.(count, total, rel);
  }

  const ignoreFile = path.join(repoDir, '.cc-sync-ignore');
  try {
    await fs.access(ignoreFile);
    await fs.copyFile(ignoreFile, getIgnorePath());
  } catch { /* no ignore file in repo */ }

  return count;
}

export interface SyncStatus {
  localFiles: string[];
  repoFiles: string[];
  onlyLocal: string[];
  onlyRepo: string[];
  common: string[];
}

export async function compareStatus(): Promise<SyncStatus> {
  const localFiles = await scanClaudeDir();
  const repoDir = getRepoDir();

  let repoFiles: string[] = [];
  try {
    repoFiles = (await walkDir(repoDir))
      .filter((f) => !f.endsWith('/') && !f.startsWith('.git'));
  } catch {
    // repo not initialized
  }

  const localSet = new Set(localFiles);
  const repoSet = new Set(repoFiles);

  return {
    localFiles,
    repoFiles,
    onlyLocal: localFiles.filter((f) => !repoSet.has(f)),
    onlyRepo: repoFiles.filter((f) => !localSet.has(f)),
    common: localFiles.filter((f) => repoSet.has(f)),
  };
}
