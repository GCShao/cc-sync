const SENSITIVE_PATTERNS = [
  /api[_-]?key$/i,
  /secret$/i,
  /token$/i,
  /password$/i,
  /credential$/i,
  /^ANTHROPIC_API_KEY$/i,
  /^OPENAI_API_KEY$/i,
  /^[A-Z_]*_KEY$/i,
  /^[A-Z_]*_SECRET$/i,
  /^[A-Z_]*_TOKEN$/i,
];

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_PATTERNS.some((p) => p.test(key));
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export function sanitizeForPush(data: unknown): unknown {
  if (data === null || data === undefined) return data;
  if (typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map((item) => sanitizeForPush(item));

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (isSensitiveKey(key) && typeof value === 'string') {
      result[key] = '';
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeForPush(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

export function smartMergeForPull(remote: unknown, local: unknown): unknown {
  if (remote === null || remote === undefined) return remote;
  if (typeof remote !== 'object' || typeof local !== 'object') return remote;
  if (local === null || local === undefined) return remote;
  if (Array.isArray(remote)) return remote;

  const result = deepClone(remote) as Record<string, unknown>;
  const localObj = local as Record<string, unknown>;

  for (const [key, remoteValue] of Object.entries(result)) {
    if (isSensitiveKey(key) && remoteValue === '' && typeof localObj[key] === 'string' && localObj[key] !== '') {
      result[key] = localObj[key];
    } else if (typeof remoteValue === 'object' && remoteValue !== null && typeof localObj[key] === 'object' && localObj[key] !== null) {
      result[key] = smartMergeForPull(remoteValue, localObj[key]);
    }
  }
  return result;
}
