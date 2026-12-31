import api from './AxiosConfig';

export const TogetherAPI = {
  getCheckins: async (dateKey, page = 1) => (await api.get('/together/checkins', { params: { dateKey, page } })).data,
  saveCheckin: async (dateKey, payload) => (await api.put(`/together/checkins/${dateKey}`, payload)).data,
  deleteCheckin: async (dateKey) => (await api.delete(`/together/checkins/${dateKey}`)).data,
  getMemories: async (page = 1) => (await api.get('/together/memories', { params: { page } })).data,
  createMemory: async (payload) => (await api.post('/together/memories', payload)).data,
  updateMemory: async (id, payload) => (await api.put(`/together/memories/${id}`, payload)).data,
  deleteMemory: async (id) => (await api.delete(`/together/memories/${id}`)).data,
};
