import simpleGit, { SimpleGit } from 'simple-git';
import fs from 'fs/promises';
import path from 'path';
import { getRepoDir } from '../utils/path';

export async function isRepoInitialized(): Promise<boolean> {
  try {
    await fs.access(path.join(getRepoDir(), '.git'));
    return true;
  } catch {
    return false;
  }
}

export async function cloneRepo(url: string): Promise<void> {
  const repoDir = getRepoDir();
  await fs.rm(repoDir, { recursive: true, force: true });
  await fs.mkdir(repoDir, { recursive: true });
  const git = simpleGit();
  await git.clone(url, repoDir);
}

export function getGit(): SimpleGit {
  return simpleGit(getRepoDir());
}

export async function pullRepo(): Promise<string> {
  const git = getGit();
  const result = await git.pull();
  return result.summary.changes ? `${result.summary.changes} 个文件变更` : '已是最新';
}

export async function commitAndPush(message: string): Promise<boolean> {
  const git = getGit();
  await git.add('.');
  const status = await git.status();
  if (status.isClean()) return false;
  await git.commit(message);
  await git.push();
  return true;
}

export async function getStatus(): Promise<{ modified: string[]; added: string[]; deleted: string[] }> {
  const git = getGit();
  const status = await git.status();
  return {
    modified: status.modified,
    added: [...status.not_added, ...status.created],
    deleted: status.deleted,
  };
}

export async function getDiff(): Promise<string> {
  const git = getGit();
  return git.diff();
}
