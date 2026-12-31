// Thin fetch wrapper. Sends the demo persona (mock mode) or the Supabase
// access token (live mode) so the Worker can apply role guards.

let persona: string | null = typeof localStorage !== "undefined" ? localStorage.getItem("dw_persona") : null;
let accessToken: string | null = null;

export function setPersona(p: string | null) {
  persona = p;
  if (p) localStorage.setItem("dw_persona", p);
  else localStorage.removeItem("dw_persona");
}
export const getPersona = () => persona;
export function setAccessToken(t: string | null) {
  accessToken = t;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (persona) headers.set("x-demo-persona", persona);
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError(0, navigator.onLine === false ? "You're offline. Check your signal and try again." : "We couldn't reach Doggywood. Check your connection and try again.");
  }
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) throw new ApiError(res.status, (data && typeof data === "object" && data.error) || `Request failed (${res.status})`);
  return data as T;
}

export const post = <T = any>(path: string, json?: unknown) => api<T>(path, { method: "POST", json: json ?? {} });
export const patch = <T = any>(path: string, json: unknown) => api<T>(path, { method: "PATCH", json });
/** `keepalive`: still gets there if the page is being closed. */
export const del = <T = any>(path: string, keepalive = false) => api<T>(path, { method: "DELETE", keepalive });

/** Raw authenticated fetch (for file downloads such as CSV exports). */
export function apiFetch(path: string): Promise<Response> {
  const headers = new Headers();
  if (persona) headers.set("x-demo-persona", persona);
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  return fetch(`/api${path}`, { headers });
}
