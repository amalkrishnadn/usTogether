import api from './AxiosConfig';

export const BucketAPI = {
  getItems: async () => {
    const { data } = await api.get('/bucket');
    return data;
  },
  createItem: async (payload) => {
    const { data } = await api.post('/bucket', payload);
    return data;
  },
  updateItem: async (id, payload) => {
    const { data } = await api.put(`/bucket/${id}`, payload);
    return data;
  },
  deleteItem: async (id) => {
    const { data } = await api.delete(`/bucket/${id}`);
    return data;
  },
};

export const WishlistAPI = {
  getItems: async () => {
    const { data } = await api.get('/wishlist');
    return data;
  },
  createItem: async (payload) => {
    const { data } = await api.post('/wishlist', payload);
    return data;
  },
  updateItem: async (id, payload) => {
    const { data } = await api.put(`/wishlist/${id}`, payload);
    return data;
  },
  deleteItem: async (id) => {
    const { data } = await api.delete(`/wishlist/${id}`);
    return data;
  },
};
