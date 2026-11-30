import type {
  AuditorDashboardResponse,
  CreateUserPayload,
  LoadPalletPayload,
  Pallet,
  PalletMovement,
  Shuttle,
  User,
  UserRole,
  WarehouseStateResponse,
} from '../types/warehouse';

const ACCESS_KEY = 'wms_access_token';
const REFRESH_KEY = 'wms_refresh_token';

export function getApiBaseUrl(): string {
  const configured =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.REACT_APP_API_BASE_URL ||
    (typeof __APP_API_BASE_URL__ !== 'undefined' ? __APP_API_BASE_URL__ : '') ||
    'http://127.0.0.1:8000';
  return configured.replace(/\/+$/, '');
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredTokens(): { access: string | null; refresh: string | null } {
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY),
  };
}

export function setStoredTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearStoredTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refresh } = getStoredTokens();
  if (!refresh) return null;

  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      if (!response.ok) {
        clearStoredTokens();
        return null;
      }
      const data = (await response.json()) as { access?: string };
      if (!data.access) {
        clearStoredTokens();
        return null;
      }
      localStorage.setItem(ACCESS_KEY, data.access);
      return data.access;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): { message: string; code?: string } {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const code = typeof obj.code === 'string' ? obj.code : undefined;
    if (typeof obj.detail === 'string' && obj.detail.trim()) {
      return { message: obj.detail, code };
    }
    for (const [field, value] of Object.entries(obj)) {
      if (Array.isArray(value) && value.length > 0) {
        return { message: `${field}: ${String(value[0])}`, code };
      }
      if (typeof value === 'string' && value.trim()) {
        return { message: value, code };
      }
    }
  }
  return { message: `Request failed with status ${fallbackStatus}` };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  { auth = true, retryOnAuthError = true }: { auth?: boolean; retryOnAuthError?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    const { access } = getStoredTokens();
    if (access) {
      headers.set('Authorization', `Bearer ${access}`);
    }
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && auth && retryOnAuthError) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return request<T>(path, options, { auth, retryOnAuthError: false });
    }
    clearStoredTokens();
    unauthorizedHandler?.();
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const { message, code } = extractErrorMessage(payload, response.status);
    throw new ApiError(message, response.status, code);
  }

  return payload as T;
}

export const api = {
  login(username: string, password: string) {
    return request<{ access: string; refresh: string; user: User }>(
      '/api/auth/login/',
      {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      },
      { auth: false, retryOnAuthError: false }
    );
  },

  getMe() {
    return request<User>('/api/auth/me/');
  },

  getWarehouseState() {
    return request<WarehouseStateResponse>('/api/warehouse/');
  },

  loadPallet(payload: LoadPalletPayload) {
    return request<{ message: string; pallet: Pallet; movement: PalletMovement }>(
      '/api/warehouse/load/',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  unloadPallet(location_code: string) {
    return request<{ message: string; unloaded_pallet: Pallet; movement: PalletMovement }>(
      '/api/warehouse/unload/',
      {
        method: 'POST',
        body: JSON.stringify({ location_code }),
      }
    );
  },

  getShuttleStatus() {
    return request<Shuttle>('/api/shuttle/');
  },

  getAuditorDashboard() {
    return request<AuditorDashboardResponse>('/api/auditor/dashboard/');
  },

  listUsers() {
    return request<User[]>('/api/users/');
  },

  createUser(payload: CreateUserPayload) {
    return request<User>('/api/users/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUser(userId: number, payload: { role?: UserRole; is_active?: boolean }) {
    return request<User>(`/api/users/${userId}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  resetUserPassword(userId: number, password: string) {
    return request<{ detail: string }>(`/api/users/${userId}/reset-password/`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  deleteUser(userId: number) {
    return request<{ detail: string }>(`/api/users/${userId}/`, {
      method: 'DELETE',
    });
  },
};
