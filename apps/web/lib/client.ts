export function csrfToken() {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith("cashout_csrf="))
    ?.split("=")[1];
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(options.method && options.method !== "GET"
        ? { "x-csrf-token": csrfToken() ?? "", "idempotency-key": crypto.randomUUID() }
        : {}),
      ...(options.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? "Request failed.");
  return data as T;
}
