/** Parses a fetch response as JSON, or returns null when the body is not JSON (platform error pages, 413s, timeouts). */
export async function readJson<T = Record<string, unknown>>(response: Response): Promise<T | null> {
  if (!response.headers.get("content-type")?.includes("application/json")) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
