import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { loadConfig, saveConfig, getToken, saveToken, addIgnoreRule } from '../src/core/config';

const TEST_DIR = path.join(os.tmpdir(), 'cc-sync-test-' + Date.now());
const SYNC_DIR = path.join(TEST_DIR, '.cc-sync');
const CONFIG_PATH = path.join(SYNC_DIR, 'config.json');
const CREDS_PATH = path.join(SYNC_DIR, 'credentials.json');

vi.mock('../src/utils/path', () => ({
  getSyncDir: () => SYNC_DIR,
  getConfigPath: () => CONFIG_PATH,
  getCredentialsPath: () => CREDS_PATH,
  getClaudeDir: () => path.join(TEST_DIR, '.claude'),
  getRepoDir: () => path.join(SYNC_DIR, 'repo'),
  getIgnorePath: () => path.join(TEST_DIR, '.claude', '.cc-sync-ignore'),
  getRepoName: () => 'claude-config',
  normalizePath: (p: string) => p.split(path.sep).join('/'),
}));

beforeEach(async () => {
  await fs.mkdir(SYNC_DIR, { recursive: true });
});

afterEach(async () => {
  await fs.rm(TEST_DIR, { recursive: true, force: true });
});

describe('config', () => {
  it('未初始化时 loadConfig 返回 null', async () => {
    const config = await loadConfig();
    expect(config).toBeNull();
  });

  it('saveConfig 后可正确 loadConfig', async () => {
    const config = {
      platform: 'github' as const,
      repoUrl: 'https://github.com/test/claude-config',
      username: 'test',
      lastSync: '2025-01-01T00:00:00Z',
    };
    await saveConfig(config);
    const loaded = await loadConfig();
    expect(loaded).toEqual(config);
  });
});

describe('credentials', () => {
  it('未设置时 getToken 返回 null', async () => {
    const token = await getToken('github');
    expect(token).toBeNull();
  });

  it('saveToken 后可正确 getToken', async () => {
    await saveToken('github', 'ghp_test_token');
    const token = await getToken('github');
    expect(token).toBe('ghp_test_token');
  });

  it('可存储多个平台的 Token', async () => {
    await saveToken('github', 'ghp_token');
    await saveToken('gitee', 'gitee_token');
    expect(await getToken('github')).toBe('ghp_token');
    expect(await getToken('gitee')).toBe('gitee_token');
  });
});

describe('addIgnoreRule', () => {
  it('新文件可添加规则', async () => {
    const ignorePath = path.join(TEST_DIR, 'test-ignore');
    await addIgnoreRule('*.log', ignorePath);
    const content = await fs.readFile(ignorePath, 'utf-8');
    expect(content).toContain('*.log');
  });

  it('不重复添加相同规则', async () => {
    const ignorePath = path.join(TEST_DIR, 'test-ignore');
    await addIgnoreRule('*.log', ignorePath);
    await addIgnoreRule('*.log', ignorePath);
    const content = await fs.readFile(ignorePath, 'utf-8');
    const count = content.split('\n').filter((l) => l === '*.log').length;
    expect(count).toBe(1);
  });
});
