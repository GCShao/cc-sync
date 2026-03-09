import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const TEST_DIR = path.join(os.tmpdir(), 'cc-sync-synctest-' + Date.now());
const CLAUDE_DIR = path.join(TEST_DIR, '.claude');
const SYNC_DIR = path.join(TEST_DIR, '.cc-sync');
const REPO_DIR = path.join(SYNC_DIR, 'repo');

vi.mock('../src/utils/path', () => ({
  getClaudeDir: () => CLAUDE_DIR,
  getSyncDir: () => SYNC_DIR,
  getRepoDir: () => REPO_DIR,
  getConfigPath: () => path.join(SYNC_DIR, 'config.json'),
  getCredentialsPath: () => path.join(SYNC_DIR, 'credentials.json'),
  getIgnorePath: () => path.join(CLAUDE_DIR, '.cc-sync-ignore'),
  getRepoName: () => 'claude-config',
  normalizePath: (p: string) => p.split(path.sep).join('/'),
}));

import { scanClaudeDir, copyToRepo, copyFromRepo, compareStatus } from '../src/core/sync';

beforeEach(async () => {
  await fs.mkdir(CLAUDE_DIR, { recursive: true });
  await fs.mkdir(REPO_DIR, { recursive: true });
});

afterEach(async () => {
  await fs.rm(TEST_DIR, { recursive: true, force: true });
});

describe('scanClaudeDir', () => {
  it('扫描 .claude 目录下的文件', async () => {
    await fs.writeFile(path.join(CLAUDE_DIR, 'CLAUDE.md'), '# test');
    await fs.writeFile(path.join(CLAUDE_DIR, 'settings.json'), '{}');
    const files = await scanClaudeDir();
    expect(files).toContain('CLAUDE.md');
    expect(files).toContain('settings.json');
  });

  it('应忽略 .cc-sync-ignore 中的规则', async () => {
    await fs.writeFile(path.join(CLAUDE_DIR, '.cc-sync-ignore'), 'projects/\n*.log\n');
    await fs.mkdir(path.join(CLAUDE_DIR, 'projects'), { recursive: true });
    await fs.writeFile(path.join(CLAUDE_DIR, 'projects', 'data.json'), '{}');
    await fs.writeFile(path.join(CLAUDE_DIR, 'debug.log'), 'log');
    await fs.writeFile(path.join(CLAUDE_DIR, 'CLAUDE.md'), '# test');

    const files = await scanClaudeDir();
    expect(files).toContain('CLAUDE.md');
    expect(files).not.toContain('projects/data.json');
    expect(files).not.toContain('debug.log');
  });

  it('空目录返回空数组', async () => {
    await fs.rm(CLAUDE_DIR, { recursive: true, force: true });
    const files = await scanClaudeDir();
    expect(files).toEqual([]);
  });
});

describe('copyToRepo', () => {
  it('复制文件到仓库并自动清洗敏感字段', async () => {
    const settings = {
      env: { ANTHROPIC_API_KEY: 'sk-ant-xxx', EDITOR: 'vim' },
    };
    await fs.writeFile(path.join(CLAUDE_DIR, 'settings.json'), JSON.stringify(settings));
    await fs.writeFile(path.join(CLAUDE_DIR, 'CLAUDE.md'), '# instructions');

    await copyToRepo(['settings.json', 'CLAUDE.md']);

    const repoSettings = JSON.parse(await fs.readFile(path.join(REPO_DIR, 'settings.json'), 'utf-8'));
    expect(repoSettings.env.ANTHROPIC_API_KEY).toBe('');
    expect(repoSettings.env.EDITOR).toBe('vim');

    const repoMd = await fs.readFile(path.join(REPO_DIR, 'CLAUDE.md'), 'utf-8');
    expect(repoMd).toBe('# instructions');
  });
});

describe('copyFromRepo', () => {
  it('从仓库复制文件到本地并保留本地敏感值', async () => {
    const localSettings = {
      env: { ANTHROPIC_API_KEY: 'sk-local-key', EDITOR: 'vim' },
    };
    await fs.writeFile(path.join(CLAUDE_DIR, 'settings.json'), JSON.stringify(localSettings));

    const repoSettings = {
      env: { ANTHROPIC_API_KEY: '', EDITOR: 'code' },
    };
    await fs.writeFile(path.join(REPO_DIR, 'settings.json'), JSON.stringify(repoSettings));
    await fs.writeFile(path.join(REPO_DIR, 'CLAUDE.md'), '# remote instructions');

    // mock ignore file
    await fs.writeFile(path.join(CLAUDE_DIR, '.cc-sync-ignore'), 'projects/\n');

    await copyFromRepo();

    const merged = JSON.parse(await fs.readFile(path.join(CLAUDE_DIR, 'settings.json'), 'utf-8'));
    expect(merged.env.ANTHROPIC_API_KEY).toBe('sk-local-key');
    expect(merged.env.EDITOR).toBe('code');

    const md = await fs.readFile(path.join(CLAUDE_DIR, 'CLAUDE.md'), 'utf-8');
    expect(md).toBe('# remote instructions');
  });
});

describe('compareStatus', () => {
  it('正确对比本地与仓库文件差异', async () => {
    await fs.writeFile(path.join(CLAUDE_DIR, '.cc-sync-ignore'), 'projects/\n');
    await fs.writeFile(path.join(CLAUDE_DIR, 'CLAUDE.md'), '# local');
    await fs.writeFile(path.join(CLAUDE_DIR, 'local-only.txt'), 'local');
    await fs.writeFile(path.join(REPO_DIR, 'CLAUDE.md'), '# repo');
    await fs.writeFile(path.join(REPO_DIR, 'repo-only.txt'), 'repo');

    const status = await compareStatus();
    expect(status.common).toContain('CLAUDE.md');
    expect(status.onlyLocal).toContain('local-only.txt');
    expect(status.onlyRepo).toContain('repo-only.txt');
  });
});
