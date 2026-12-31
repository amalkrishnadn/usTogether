import api from './AxiosConfig';

export const WorkspaceAPI = {
  createWorkspace: async (payload) => {
    const { data } = await api.post('/workspace', payload);
    return data;
  },
  joinWorkspace: async (inviteCode) => {
    const { data } = await api.post('/workspace/join', { inviteCode });
    return data;
  },
  getWorkspace: async () => {
    const { data } = await api.get('/workspace');
    return data;
  },
  getRelationship: async (timeZone) => {
    const { data } = await api.get('/workspace/relationship', { params: { timeZone } });
    return data;
  },
  updateWorkspace: async (payload) => {
    const { data } = await api.put('/workspace', payload);
    return data;
  },
  generateInvite: async () => {
    const { data } = await api.post('/workspace/invite');
    return data;
  },
  verifyInvite: async (code) => {
    const { data } = await api.get(`/workspace/invite/${encodeURIComponent(code)}`);
    return data;
  },
};
