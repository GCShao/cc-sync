import type { PlatformAPI } from './base';
import { GitHubPlatform } from './github';
import { GiteePlatform } from './gitee';
import { GitLabPlatform } from './gitlab';

const platforms: Record<string, PlatformAPI> = {
  github: new GitHubPlatform(),
  gitee: new GiteePlatform(),
  gitlab: new GitLabPlatform(),
};

export function getPlatform(name: string): PlatformAPI {
  const p = platforms[name];
  if (!p) throw new Error(`不支持的平台: ${name}，可选: ${Object.keys(platforms).join(', ')}`);
  return p;
}

export type { PlatformAPI } from './base';
