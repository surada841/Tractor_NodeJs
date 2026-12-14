import axios from "axios";

let authTokenProvider: (() => string | null) | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function configureApiClientAuth(options: {
  getToken: () => string | null;
  onUnauthorized?: () => void;
}) {
  authTokenProvider = options.getToken;
  unauthorizedHandler = options.onUnauthorized ?? null;
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const apiClient = axios.create({
  baseURL: import.meta.env["VITE_API_BASE_URL"] ?? "/api",
  headers: { "Content-Type": "application/json" },
  timeout: 30_000,
});

apiClient.interceptors.request.use((config) => {
  config.headers.set("X-Request-Id", createRequestId());
  const token = authTokenProvider?.();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);

export async function apiGet<T>(path: string): Promise<T> {
  const response = await apiClient.get<T>(path);
  return response.data;
}

export async function apiPost<T, B>(path: string, body: B): Promise<T> {
  const response = await apiClient.post<T>(path, body);
  return response.data;
}

export async function apiPut<T, B>(path: string, body: B): Promise<T> {
  const response = await apiClient.put<T>(path, body);
  return response.data;
}

export async function apiDelete(path: string): Promise<void> {
  await apiClient.delete(path);
}
