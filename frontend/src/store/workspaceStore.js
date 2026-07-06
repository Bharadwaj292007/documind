import { create } from 'zustand';
import api from '../services/api';

export const useWorkspaceStore = create((set, get) => ({
  workspaces: [],
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: null,

  async fetchWorkspaces() {
    set({ status: 'loading', error: null });
    try {
      const res = await api.get('/workspaces');
      set({ workspaces: res.data.workspaces, status: 'ready' });
    } catch (err) {
      set({ status: 'error', error: err.response?.data?.error?.message || 'Failed to load workspaces' });
    }
  },

  async createWorkspace(name) {
    const res = await api.post('/workspaces', { name });
    set({ workspaces: [res.data.workspace, ...get().workspaces] });
    return res.data.workspace;
  },

  async renameWorkspace(id, name) {
    const res = await api.patch(`/workspaces/${id}`, { name });
    set({
      workspaces: get().workspaces.map((w) => (w._id === id ? res.data.workspace : w)),
    });
  },

  async deleteWorkspace(id) {
    await api.delete(`/workspaces/${id}`);
    set({ workspaces: get().workspaces.filter((w) => w._id !== id) });
  },
}));
