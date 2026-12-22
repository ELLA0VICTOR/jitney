/** Small things kept in this browser. Without storage, such as in some private windows, they last until the page closes. */
const memory = new Map<string, string>();

export function recall<T>(key: string, fallback: T): T {
  let text = memory.get(key);
  try {
    text = localStorage.getItem(key) ?? text;
  } catch { /* Storage is off, so the copy in memory has to do. */ }
  if (text === undefined) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function remember(key: string, value: unknown) {
  const text = JSON.stringify(value);
  memory.set(key, text);
  try {
    localStorage.setItem(key, text);
  } catch { /* The copy in memory still works for this visit. */ }
}
