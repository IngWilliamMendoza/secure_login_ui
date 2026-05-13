import { atom, computed } from 'nanostores';
import { jwtDecode }       from 'jwt-decode';

// ═══════════════════════════════════════
// TIPOS
// ═══════════════════════════════════════

interface JwtPayload {
  sub:  string;
  exp:  number;
  iat?: number;
}

interface ApiUser {
  id:          number;
  username:    string;
  email:       string;
  is_active:   boolean;
  is_verified: boolean;
  created_at:  string;
  last_login:  string;
}

interface AuthState {
  token:     string | null;
  payload:   JwtPayload | null;
  user:      ApiUser | null;
  isLoading: boolean;
}

// ═══════════════════════════════════════
// ESTADO
// ═══════════════════════════════════════

export const authStore = atom<AuthState>({
  token:     null,
  payload:   null,
  user:      null,
  isLoading: false,
});

// ═══════════════════════════════════════
// COMPUTED
// ═══════════════════════════════════════

export const isAuthenticated = computed(authStore, (state) => {
  if (!state.token || !state.payload) return false;
  const now = Math.floor(Date.now() / 1000);
  return state.payload.exp > now;
});

// ═══════════════════════════════════════
// ACCIONES
// ═══════════════════════════════════════

export function setToken(token: string, user: ApiUser): void {
  try {
    const payload = jwtDecode<JwtPayload>(token);
    authStore.set({ token, payload, user, isLoading: false });
  } catch (error) {
    console.error('[authStore] Token inválido:', error);
    clearToken();
  }
}

export function clearToken(): void {
  authStore.set({ token: null, payload: null, user: null, isLoading: false });
}

export function setLoading(isLoading: boolean): void {
  authStore.set({ ...authStore.get(), isLoading });
}

export function getToken(): string | null {
  return authStore.get().token;
}