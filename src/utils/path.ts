import os from 'os';
import path from 'path';

const REPO_NAME = 'claude-config';

export function getClaudeDir(): string {
  return path.join(os.homedir(), '.claude');
}

export function getSyncDir(): string {
  return path.join(os.homedir(), '.cc-sync');
}

export function getRepoDir(): string {
  return path.join(getSyncDir(), 'repo');
}

export function getConfigPath(): string {
  return path.join(getSyncDir(), 'config.json');
}

export function getCredentialsPath(): string {
  return path.join(getSyncDir(), 'credentials.json');
}

export function getIgnorePath(): string {
  return path.join(getClaudeDir(), '.cc-sync-ignore');
}

export function getRepoName(): string {
  return REPO_NAME;
}

export function normalizePath(p: string): string {
  return p.split(path.sep).join('/');
}
