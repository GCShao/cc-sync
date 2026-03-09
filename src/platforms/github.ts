import { Octokit } from '@octokit/rest';
import type { PlatformAPI } from './base';

export class GitHubPlatform implements PlatformAPI {
  readonly name = 'github';

  async validateToken(token: string): Promise<string> {
    const octokit = new Octokit({ auth: token });
    const { data } = await octokit.users.getAuthenticated();
    return data.login;
  }

  async findRepo(repoName: string, token: string): Promise<string | null> {
    const octokit = new Octokit({ auth: token });
    const { data: user } = await octokit.users.getAuthenticated();
    try {
      const { data: repo } = await octokit.repos.get({ owner: user.login, repo: repoName });
      return repo.html_url;
    } catch {
      return null;
    }
  }

  async createRepo(repoName: string, token: string): Promise<string> {
    const octokit = new Octokit({ auth: token });
    const { data } = await octokit.repos.createForAuthenticatedUser({
      name: repoName,
      private: true,
      description: 'Claude Code configuration sync (managed by cc-sync)',
      auto_init: true,
    });
    return data.html_url;
  }

  getCloneUrl(repoUrl: string, token: string): string {
    const url = new URL(repoUrl.endsWith('.git') ? repoUrl : `${repoUrl}.git`);
    url.username = token;
    return url.toString();
  }
}
