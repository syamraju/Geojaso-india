import type { ApiResponse } from "@/types/api";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8080";

/** Resolve a server-relative path (e.g. an uploaded file URL) to an absolute URL on the API origin. */
export function resolveApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return new URL(pathOrUrl, BASE_URL).toString();
}

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

let getToken: (() => string | undefined) | null = null;

export function setTokenProvider(provider: () => string | undefined): void {
  getToken = provider;
}

function buildHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const token = getToken?.();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined | null>): string {
  const url = new URL(path, BASE_URL);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  params?: Record<string, string | number | boolean | undefined | null>,
): Promise<ApiResponse<T>> {
  const url = buildUrl(path, params);

  const init: RequestInit = {
    method,
    headers: buildHeaders(),
  };

  if (body !== undefined && method !== "GET") {
    init.body = JSON.stringify(body);
  }

  const response = await fetch(url, init);

  if (response.status === 401) {
    if (!import.meta.env.DEV) {
      window.location.href = "/";
    }
    return {
      success: false,
      data: null,
      error: "Authentication required.",
      timestamp: new Date().toISOString(),
    };
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "Unknown error");
    return {
      success: false,
      data: null,
      error: `Request failed (${response.status}): ${errorBody}`,
      timestamp: new Date().toISOString(),
    };
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {
      success: true,
      data: null as unknown as T,
      error: null,
      timestamp: new Date().toISOString(),
    };
  }

  const json = await response.json();

  // Backend PageResponse puts items in 'data' and pagination at top-level.
  // Frontend expects ApiResponse.data to contain { content, totalElements, ... }
  if (
    json != null &&
    typeof json === "object" &&
    "totalElements" in json &&
    "totalPages" in json &&
    Array.isArray(json.data)
  ) {
    return {
      success: json.success,
      data: {
        content: json.data,
        totalElements: json.totalElements,
        totalPages: json.totalPages,
        page: json.page,
        size: json.size,
        hasNext: json.page < json.totalPages - 1,
        hasPrevious: json.page > 0,
      } as unknown as T,
      error: json.error ?? null,
      timestamp: json.timestamp ?? new Date().toISOString(),
    };
  }

  return json as ApiResponse<T>;
}

async function uploadRequest<T>(path: string, formData: FormData): Promise<ApiResponse<T>> {
  const url = buildUrl(path);
  // Do NOT set Content-Type — the browser sets the multipart boundary itself.
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken?.();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  try {
    const response = await fetch(url, { method: "POST", headers, body: formData });

    if (response.status === 401) {
      if (!import.meta.env.DEV) window.location.href = "/";
      return { success: false, data: null, error: "Authentication required.", timestamp: new Date().toISOString() };
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "Unknown error");
      return { success: false, data: null, error: `Upload failed (${response.status}): ${errorBody}`, timestamp: new Date().toISOString() };
    }

    return (await response.json()) as ApiResponse<T>;
  } catch (error: unknown) {
    return { success: false, data: null, error: error instanceof Error ? error.message : "Upload failed.", timestamp: new Date().toISOString() };
  }
}

export const apiClient = {
  get<T>(path: string, params?: Record<string, string | number | boolean | undefined | null>): Promise<ApiResponse<T>> {
    return request<T>("GET", path, undefined, params);
  },

  upload<T>(path: string, formData: FormData): Promise<ApiResponse<T>> {
    return uploadRequest<T>(path, formData);
  },

  post<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return request<T>("POST", path, body);
  },

  put<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return request<T>("PUT", path, body);
  },

  delete<T>(path: string): Promise<ApiResponse<T>> {
    return request<T>("DELETE", path);
  },
};
