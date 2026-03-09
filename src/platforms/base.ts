export interface PlatformAPI {
  readonly name: string;
  validateToken(token: string): Promise<string>;
  findRepo(repoName: string, token: string): Promise<string | null>;
  createRepo(repoName: string, token: string): Promise<string>;
  getCloneUrl(repoUrl: string, token: string): string;
}
