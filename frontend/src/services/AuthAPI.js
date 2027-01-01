import api from './AxiosConfig';

export const AuthAPI = {
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  logout: async () => {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  getMe: async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data } = await api.get('/auth/me');
        if (!data?.success || !data.user) throw new Error('Invalid session response');
        return data;
      } catch (error) {
        const status = error?.response?.status;
        if (attempt || (status && ![502, 503, 504].includes(status))) throw error;
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
  },
  updateProfile: async (payload) => {
    const { data } = await api.put('/auth/profile', payload);
    return data;
  },
  changePassword: async (payload) => {
    const { data } = await api.put('/auth/password', payload);
    return data;
  },
};
