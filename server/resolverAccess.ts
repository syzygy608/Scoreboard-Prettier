import { createHash, timingSafeEqual } from 'node:crypto';

const windowMs = 60_000;
const attemptLimit = 8;
const digest = (value: string) => createHash('sha256').update(value).digest();

export function createResolverAccess(pin: string | undefined) {
  const secret = pin?.trim();
  const expected = secret ? digest(secret) : null;
  const attemptsByClient = new Map<string, number>();

  let resetAt = 0;
  return (suppliedPin?: string, client = 'unknown') => {
    if (!expected) return { status: 503, error: '伺服器尚未設定開榜 PIN。' };
    if (!suppliedPin) return { status: 401, error: '請輸入開榜 PIN。' };

    const now = Date.now();
    if (now >= resetAt) {
      attemptsByClient.clear();
      resetAt = now + windowMs;
    }

    const attempts = attemptsByClient.get(client) ?? 0;
    if (attempts >= attemptLimit) {
      return { status: 429, error: '嘗試次數過多，請稍後再試。', retryAfter: Math.ceil((resetAt - now) / 1000) };
    }
    if (timingSafeEqual(expected, digest(suppliedPin))) {
      attemptsByClient.delete(client);
      return null;
    }
    attemptsByClient.set(client, attempts + 1);
    return { status: 401, error: '開榜 PIN 不正確。' };
  };
}
