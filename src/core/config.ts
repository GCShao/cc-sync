import fs from 'fs/promises';
import path from 'path';
import { getConfigPath, getCredentialsPath, getSyncDir } from '../utils/path';

export interface SyncConfig {
  platform: 'github' | 'gitee' | 'gitlab';
  repoUrl: string;
  username: string;
  lastSync?: string;
}

export type Platform = SyncConfig['platform'];

async function ensureSyncDir(): Promise<void> {
  await fs.mkdir(getSyncDir(), { recursive: true });
}

export async function loadConfig(): Promise<SyncConfig | null> {
  try {
    const data = await fs.readFile(getConfigPath(), 'utf-8');
    return JSON.parse(data) as SyncConfig;
  } catch {
    return null;
  }
}

export async function saveConfig(config: SyncConfig): Promise<void> {
  await ensureSyncDir();
  await fs.writeFile(getConfigPath(), JSON.stringify(config, null, 2), 'utf-8');
}

export async function getToken(platform: string): Promise<string | null> {
  try {
    const data = await fs.readFile(getCredentialsPath(), 'utf-8');
    const creds = JSON.parse(data) as Record<string, string>;
    return creds[platform] ?? null;
  } catch {
    return null;
  }
}

export async function saveToken(platform: string, token: string): Promise<void> {
  await ensureSyncDir();
  let creds: Record<string, string> = {};
  try {
    const data = await fs.readFile(getCredentialsPath(), 'utf-8');
    creds = JSON.parse(data);
  } catch {
    // first time
  }
  creds[platform] = token;

  const credPath = getCredentialsPath();
  await fs.writeFile(credPath, JSON.stringify(creds, null, 2), 'utf-8');
  await fs.chmod(credPath, 0o600);
}

export async function listConfig(): Promise<{ config: SyncConfig | null; platforms: string[] }> {
  const config = await loadConfig();
  let platforms: string[] = [];
  try {
    const data = await fs.readFile(getCredentialsPath(), 'utf-8');
    platforms = Object.keys(JSON.parse(data));
  } catch {
    // no credentials
  }
  return { config, platforms };
}

export async function addIgnoreRule(rule: string, ignorePath: string): Promise<void> {
  let content = '';
  try {
    content = await fs.readFile(ignorePath, 'utf-8');
  } catch {
    // new file
  }
  const lines = content.split('\n').filter(Boolean);
  if (!lines.includes(rule)) {
    lines.push(rule);
    await fs.writeFile(ignorePath, lines.join('\n') + '\n', 'utf-8');
  }
}
