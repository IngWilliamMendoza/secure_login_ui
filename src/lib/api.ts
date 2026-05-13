import axios from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios';
import { setToken, clearToken, getToken } from '../stores/authStore';

// ═══════════════════════════════════════
// CONFIGURACIÓN DESDE VARIABLES DE ENTORNO
// ═══════════════════════════════════════

const BASE_URL = import.meta.env.PUBLIC_API_BASE_URL;

if (!BASE_URL) {
  throw new Error('[api] PUBLIC_API_BASE_URL no está definida en el archivo .env');
}

// ═══════════════════════════════════════
// INSTANCIA BASE
// ═══════════════════════════════════════

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ═══════════════════════════════════════
// INTERCEPTOR — REQUEST
// ═══════════════════════════════════════

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ═══════════════════════════════════════
// INTERCEPTOR — RESPONSE
// ═══════════════════════════════════════

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject:  (error: unknown) => void;
}> = [];

function processPendingQueue(error: unknown, token: string | null): void {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token!);
    }
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    const is401          = error.response?.status === 401;
    const alreadyRetried = originalRequest._retry;

    if (!is401 || alreadyRetried) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingQueue.push({
          resolve: (token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(api(originalRequest));
          },
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const { data } = await axios.post(
        `${BASE_URL}/auth/refresh`,   // ← usa la variable de entorno
        {},
        { withCredentials: true }
      );

      const newToken: string = data.access_token;
      setToken(newToken);
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      processPendingQueue(null, newToken);
      return api(originalRequest);

    } catch (refreshError) {
      processPendingQueue(refreshError, null);
      clearToken();
      window.location.href = '/login';
      return Promise.reject(refreshError);

    } finally {
      isRefreshing = false;
    }
  }
);

export default api;