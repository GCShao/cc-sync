import { Command } from 'commander';
import { input, confirm, select } from '@inquirer/prompts';
import chalk from 'chalk';
import { loadConfig, saveConfig, getToken, saveToken, listConfig, addIgnoreRule } from '../core/config';
import type { Platform } from '../core/config';
import { scanClaudeDir, copyToRepo, copyFromRepo, compareStatus, type ProgressCallback } from '../core/sync';
import { getPlatform } from '../platforms/index';
import { cloneRepo, isRepoInitialized, pullRepo, commitAndPush } from '../git/repo';
import { getRepoName, getIgnorePath } from '../utils/path';

const program = new Command();

function makeProgressLogger(action: '推送中' | '拉取中'): ProgressCallback {
  return (current, total, file) => {
    process.stdout.write(`\r${chalk.gray(`${action} [${current}/${total}] ${file}`)}`);
  };
}

function clearProgressLine(): void {
  process.stdout.write('\r\x1b[K');
}

program
  .name('cc-sync')
  .description('Claude Code 配置同步工具')
  .version('0.1.0');

// ── login ──
program
  .command('login')
  .description('配置平台 PAT')
  .requiredOption('--platform <platform>', '平台 (github/gitee/gitlab)')
  .action(async (opts) => {
    const platform = opts.platform as Platform;
    const api = getPlatform(platform);

    const token = await input({
      message: `请输入 ${platform} Personal Access Token:`,
    });

    try {
      console.log(chalk.gray('验证 Token...'));
      const username = await api.validateToken(token);
      await saveToken(platform, token);
      console.log(chalk.green(`✓ 登录成功！用户: ${username}`));
    } catch (err: any) {
      console.error(chalk.red(`✗ Token 验证失败: ${err.message}`));
      process.exit(1);
    }
  });

// ── init ──
program
  .command('init')
  .description('初始化同步仓库')
  .option('--platform <platform>', '平台 (github/gitee/gitlab)')
  .action(async (opts) => {
    let platform = opts.platform as Platform | undefined;
    const repoName = getRepoName();

    if (!platform) {
      const config = await loadConfig();
      if (config) {
        platform = config.platform;
        console.log(chalk.gray(`使用已配置平台: ${platform}`));
      } else {
        platform = await select({
          message: '选择平台:',
          choices: [
            { name: 'GitHub', value: 'github' as Platform },
            { name: 'Gitee', value: 'gitee' as Platform },
            { name: 'GitLab', value: 'gitlab' as Platform },
          ],
        });
      }
    }

    const token = await getToken(platform);
    if (!token) {
      console.error(chalk.red(`✗ 未找到 ${platform} 的 Token，请先运行: cc-sync login --platform ${platform}`));
      process.exit(1);
    }

    const api = getPlatform(platform);
    let username: string;
    try {
      username = await api.validateToken(token);
    } catch {
      console.error(chalk.red('✗ Token 已失效，请重新登录'));
      process.exit(1);
    }

    console.log(chalk.gray(`搜索仓库 ${repoName}...`));
    const existingUrl = await api.findRepo(repoName, token);

    let repoUrl: string;
    if (existingUrl) {
      console.log(chalk.yellow(`找到已有仓库: ${existingUrl}`));
      const useExisting = await confirm({ message: '是否连接到此仓库？', default: true });
      if (!useExisting) {
        console.log(chalk.gray('已取消'));
        return;
      }
      repoUrl = existingUrl;
    } else {
      const doCreate = await confirm({ message: `在 ${platform} 创建私有仓库 ${repoName}？`, default: true });
      if (!doCreate) {
        console.log(chalk.gray('已取消'));
        return;
      }
      console.log(chalk.gray('创建仓库...'));
      repoUrl = await api.createRepo(repoName, token);
      console.log(chalk.green(`✓ 仓库已创建: ${repoUrl}`));
    }

    console.log(chalk.gray('克隆仓库...'));
    const cloneUrl = api.getCloneUrl(repoUrl, token);
    await cloneRepo(cloneUrl);

    await saveConfig({ platform, repoUrl, username });
    console.log(chalk.green('✓ 初始化完成！'));
  });

// ── push ──
program
  .command('push')
  .description('推送配置到远程仓库')
  .action(async () => {
    const config = await loadConfig();
    if (!config || !(await isRepoInitialized())) {
      console.error(chalk.red('✗ 未初始化，请先运行: cc-sync init'));
      process.exit(1);
    }

    const token = await getToken(config.platform);
    if (!token) {
      console.error(chalk.red('✗ Token 缺失，请重新登录'));
      process.exit(1);
    }

    console.log(chalk.gray('扫描配置文件...'));
    const files = await scanClaudeDir();
    if (files.length === 0) {
      console.log(chalk.yellow('未找到需要同步的配置文件'));
      return;
    }
    console.log(chalk.gray(`找到 ${files.length} 个文件`));

    const count = await copyToRepo(files, makeProgressLogger('推送中'));
    clearProgressLine();
    console.log(chalk.gray(`已处理 ${count} 个文件（敏感字段已置空）`));

    const pushed = await commitAndPush(`sync: ${new Date().toISOString()}`);
    if (pushed) {
      await saveConfig({ ...config, lastSync: new Date().toISOString() });
      console.log(chalk.green('✓ 推送成功！'));
    } else {
      console.log(chalk.yellow('无变更需要推送'));
    }
  });

// ── pull ──
program
  .command('pull')
  .description('从远程仓库拉取配置')
  .action(async () => {
    const config = await loadConfig();
    if (!config || !(await isRepoInitialized())) {
      console.error(chalk.red('✗ 未初始化，请先运行: cc-sync init'));
      process.exit(1);
    }

    console.log(chalk.gray('拉取远程更新...'));
    const pullResult = await pullRepo();
    console.log(chalk.gray(pullResult));

    const count = await copyFromRepo(makeProgressLogger('拉取中'));
    clearProgressLine();
    await saveConfig({ ...config, lastSync: new Date().toISOString() });
    console.log(chalk.green(`✓ 已同步 ${count} 个文件到本地（本地密钥已保留）`));
  });

// ── status ──
program
  .command('status')
  .description('查看同步状态')
  .action(async () => {
    const config = await loadConfig();
    if (!config) {
      console.log(chalk.yellow('未初始化。请运行: cc-sync init'));
      return;
    }

    console.log(chalk.bold('同步配置:'));
    console.log(`  平台: ${config.platform}`);
    console.log(`  仓库: ${config.repoUrl}`);
    console.log(`  用户: ${config.username}`);
    console.log(`  上次同步: ${config.lastSync ?? '从未'}`);
    console.log();

    if (await isRepoInitialized()) {
      const syncStatus = await compareStatus();
      console.log(chalk.bold('文件状态:'));
      console.log(`  本地文件: ${syncStatus.localFiles.length}`);
      console.log(`  仓库文件: ${syncStatus.repoFiles.length}`);
      if (syncStatus.onlyLocal.length > 0) {
        console.log(chalk.green(`  仅本地: ${syncStatus.onlyLocal.length}`));
        syncStatus.onlyLocal.forEach((f) => console.log(chalk.green(`    + ${f}`)));
      }
      if (syncStatus.onlyRepo.length > 0) {
        console.log(chalk.red(`  仅远程: ${syncStatus.onlyRepo.length}`));
        syncStatus.onlyRepo.forEach((f) => console.log(chalk.red(`    - ${f}`)));
      }
    }
  });

// ── config ──
const configCmd = program
  .command('config')
  .description('配置管理');

configCmd
  .command('list')
  .description('列出当前配置')
  .action(async () => {
    const { config, platforms } = await listConfig();
    console.log(chalk.bold('已登录平台:'), platforms.length > 0 ? platforms.join(', ') : '无');
    if (config) {
      console.log(chalk.bold('同步配置:'));
      console.log(JSON.stringify(config, null, 2));
    } else {
      console.log(chalk.gray('未初始化'));
    }
  });

configCmd
  .command('ignore')
  .description('添加忽略规则')
  .argument('<path>', '要忽略的路径')
  .action(async (rulePath: string) => {
    await addIgnoreRule(rulePath, getIgnorePath());
    console.log(chalk.green(`✓ 已添加忽略规则: ${rulePath}`));
  });

program.parse();
