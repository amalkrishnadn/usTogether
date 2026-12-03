import api from './AxiosConfig';

export const EventAPI = {
  getEvents: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== '' && value !== 'All'
      )
    );
    const { data } = await api.get('/events', { params: cleanParams });
    return data;
  },
  createEvent: async (payload) => {
    const { data } = await api.post('/events', payload);
    return data;
  },
  updateEvent: async (id, payload) => {
    const { data } = await api.put(`/events/${id}`, payload);
    return data;
  },
  deleteEvent: async (id) => {
    const { data } = await api.delete(`/events/${id}`);
    return data;
  },
};
