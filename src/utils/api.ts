export async function resilientFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  retries = 2
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(input, init);
      if (
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < retries
      ) {
        await new Promise((r) => window.setTimeout(r, 800 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => window.setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Network request failed.');
}

export async function safeReadJson<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  try {
    const raw = await res.text();
    return raw ? (JSON.parse(raw) as T) : ({} as T);
  } catch {
    return null;
  }
}
