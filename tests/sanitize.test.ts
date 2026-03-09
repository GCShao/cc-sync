import { describe, it, expect } from 'vitest';
import { isSensitiveKey, sanitizeForPush, smartMergeForPull } from '../src/core/sanitize';

describe('isSensitiveKey', () => {
  it('应识别常见敏感字段名', () => {
    expect(isSensitiveKey('ANTHROPIC_API_KEY')).toBe(true);
    expect(isSensitiveKey('OPENAI_API_KEY')).toBe(true);
    expect(isSensitiveKey('api_key')).toBe(true);
    expect(isSensitiveKey('API_KEY')).toBe(true);
    expect(isSensitiveKey('SECRET_KEY')).toBe(true);
    expect(isSensitiveKey('access_token')).toBe(true);
    expect(isSensitiveKey('AUTH_TOKEN')).toBe(true);
    expect(isSensitiveKey('password')).toBe(true);
    expect(isSensitiveKey('DB_SECRET')).toBe(true);
  });

  it('应放过非敏感字段名', () => {
    expect(isSensitiveKey('name')).toBe(false);
    expect(isSensitiveKey('version')).toBe(false);
    expect(isSensitiveKey('theme')).toBe(false);
    expect(isSensitiveKey('language')).toBe(false);
    expect(isSensitiveKey('enabled')).toBe(false);
  });
});

describe('sanitizeForPush', () => {
  it('应将敏感字段值置空', () => {
    const input = {
      env: {
        ANTHROPIC_API_KEY: 'sk-ant-123456',
        OTHER_API_KEY: 'some-key',
        NORMAL_VAR: 'keep-this',
      },
    };
    const result = sanitizeForPush(input) as any;
    expect(result.env.ANTHROPIC_API_KEY).toBe('');
    expect(result.env.OTHER_API_KEY).toBe('');
    expect(result.env.NORMAL_VAR).toBe('keep-this');
  });

  it('应递归处理嵌套对象', () => {
    const input = {
      level1: {
        level2: {
          SECRET_KEY: 'my-secret',
          name: 'test',
        },
      },
    };
    const result = sanitizeForPush(input) as any;
    expect(result.level1.level2.SECRET_KEY).toBe('');
    expect(result.level1.level2.name).toBe('test');
  });

  it('应保持非对象值不变', () => {
    expect(sanitizeForPush(null)).toBe(null);
    expect(sanitizeForPush(undefined)).toBe(undefined);
    expect(sanitizeForPush('string')).toBe('string');
    expect(sanitizeForPush(42)).toBe(42);
  });

  it('应处理数组中的对象', () => {
    const input = [{ API_KEY: 'secret', name: 'a' }];
    const result = sanitizeForPush(input) as any[];
    expect(result[0].API_KEY).toBe('');
    expect(result[0].name).toBe('a');
  });

  it('不应修改原始对象', () => {
    const input = { env: { API_KEY: 'secret' } };
    sanitizeForPush(input);
    expect(input.env.API_KEY).toBe('secret');
  });
});

describe('smartMergeForPull', () => {
  it('远程敏感字段为空且本地非空时保留本地值', () => {
    const remote = { env: { ANTHROPIC_API_KEY: '', name: 'remote' } };
    const local = { env: { ANTHROPIC_API_KEY: 'sk-local-123', name: 'local' } };
    const result = smartMergeForPull(remote, local) as any;
    expect(result.env.ANTHROPIC_API_KEY).toBe('sk-local-123');
    expect(result.env.name).toBe('remote');
  });

  it('远程非敏感字段应覆盖本地', () => {
    const remote = { theme: 'dark', version: 2 };
    const local = { theme: 'light', version: 1 };
    const result = smartMergeForPull(remote, local) as any;
    expect(result.theme).toBe('dark');
    expect(result.version).toBe(2);
  });

  it('远程敏感字段非空时使用远程值', () => {
    const remote = { env: { API_KEY: 'new-key' } };
    const local = { env: { API_KEY: 'old-key' } };
    const result = smartMergeForPull(remote, local) as any;
    expect(result.env.API_KEY).toBe('new-key');
  });

  it('本地为 null 时直接用远程值', () => {
    const remote = { env: { API_KEY: '' } };
    const result = smartMergeForPull(remote, null) as any;
    expect(result.env.API_KEY).toBe('');
  });

  it('应递归合并嵌套对象', () => {
    const remote = { a: { b: { SECRET_KEY: '', value: 'new' } } };
    const local = { a: { b: { SECRET_KEY: 'local-secret', value: 'old' } } };
    const result = smartMergeForPull(remote, local) as any;
    expect(result.a.b.SECRET_KEY).toBe('local-secret');
    expect(result.a.b.value).toBe('new');
  });
});
