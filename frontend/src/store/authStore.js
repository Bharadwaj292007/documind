import { create } from 'zustand';
import api, { setAccessToken } from '../services/api';

export const useAuthStore = create((set, get) => ({
  user: null,
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: null,

  async bootstrap() {
    // Try to silently refresh using the httpOnly cookie on app load.
    set({ status: 'loading' });
    try {
      const res = await api.post('/auth/refresh');
      setAccessToken(res.data.accessToken);
      set({ user: res.data.user, status: 'ready', error: null });
    } catch {
      set({ user: null, status: 'ready' });
    }
  },

  async register({ email, password, name }) {
    set({ error: null });
    const res = await api.post('/auth/register', { email, password, name });
    setAccessToken(res.data.accessToken);
    set({ user: res.data.user });
  },

  async login({ email, password }) {
    set({ error: null });
    const res = await api.post('/auth/login', { email, password });
    setAccessToken(res.data.accessToken);
    set({ user: res.data.user });
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      set({ user: null });
    }
  },

  clearError() {
    set({ error: null });
  },

  _get: get,
}));
