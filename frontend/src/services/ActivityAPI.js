import api from './AxiosConfig';

export const ActivityAPI = {
  getActivities: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== '' && value !== 'All'
      )
    );
    const { data } = await api.get('/activities', { params: cleanParams });
    return data;
  },
};
