import api from './AxiosConfig';

export const ShoppingAPI = {
  getItems: async () => (await api.get('/shopping')).data,
  createItem: async (payload) => (await api.post('/shopping', payload)).data,
  updateItem: async (id, payload) => (await api.put(`/shopping/${id}`, payload)).data,
  deleteItem: async (id) => (await api.delete(`/shopping/${id}`)).data,
};
