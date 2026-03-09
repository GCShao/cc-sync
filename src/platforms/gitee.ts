import axios from 'axios';
import type { PlatformAPI } from './base';

const GITEE_API = 'https://gitee.com/api/v5';

export class GiteePlatform implements PlatformAPI {
  readonly name = 'gitee';

  async validateToken(token: string): Promise<string> {
    const { data } = await axios.get(`${GITEE_API}/user`, {
      params: { access_token: token },
    });
    return data.login;
  }

  async findRepo(repoName: string, token: string): Promise<string | null> {
    const username = await this.validateToken(token);
    try {
      const { data } = await axios.get(`${GITEE_API}/repos/${username}/${repoName}`, {
        params: { access_token: token },
      });
      return data.html_url;
    } catch {
      return null;
    }
  }

  async createRepo(repoName: string, token: string): Promise<string> {
    const { data } = await axios.post(`${GITEE_API}/user/repos`, {
      access_token: token,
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
