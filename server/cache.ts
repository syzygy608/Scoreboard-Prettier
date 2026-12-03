export function cacheFor<T>(ttlMs: number, read: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  let expiresAt = 0;

  return () => {
    if (pending && expiresAt > Date.now()) return pending;

    // Treat an in-flight read as fresh so concurrent requests share it.
    expiresAt = Infinity;
    pending = Promise.resolve().then(read).then(value => {
      expiresAt = Date.now() + ttlMs;
      return value;
    }).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}
