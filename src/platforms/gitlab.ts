import axios from 'axios';
import type { PlatformAPI } from './base';

const GITLAB_API = 'https://gitlab.com/api/v4';

export class GitLabPlatform implements PlatformAPI {
  readonly name = 'gitlab';

  async validateToken(token: string): Promise<string> {
    const { data } = await axios.get(`${GITLAB_API}/user`, {
      headers: { 'PRIVATE-TOKEN': token },
    });
    return data.username;
  }

  async findRepo(repoName: string, token: string): Promise<string | null> {
    const username = await this.validateToken(token);
    try {
      const { data } = await axios.get(
        `${GITLAB_API}/projects/${encodeURIComponent(`${username}/${repoName}`)}`,
        { headers: { 'PRIVATE-TOKEN': token } },
      );
      return data.web_url;
    } catch {
      return null;
    }
  }

  async createRepo(repoName: string, token: string): Promise<string> {
    const { data } = await axios.post(
      `${GITLAB_API}/projects`,
      { name: repoName, visibility: 'private', description: 'Claude Code configuration sync (managed by cc-sync)', initialize_with_readme: true },
      { headers: { 'PRIVATE-TOKEN': token } },
    );
    return data.web_url;
  }

  getCloneUrl(repoUrl: string, token: string): string {
    const url = new URL(repoUrl.endsWith('.git') ? repoUrl : `${repoUrl}.git`);
    url.username = 'oauth2';
    url.password = token;
    return url.toString();
  }
}
