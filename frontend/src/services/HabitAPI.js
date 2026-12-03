import api from './AxiosConfig';

export const HabitAPI = {
  getHabits: async (dateKey) => {
    const { data } = await api.get('/habits', {
      params: dateKey ? { dateKey } : undefined,
    });
    return data;
  },
  createHabit: async (payload) => {
    const { data } = await api.post('/habits', payload);
    return data;
  },
  updateHabit: async (id, payload) => {
    const { data } = await api.put(`/habits/${id}`, payload);
    return data;
  },
  deleteHabit: async (id) => {
    const { data } = await api.delete(`/habits/${id}`);
    return data;
  },
  checkIn: async (id, dateKey) => {
    const { data } = await api.post(`/habits/${id}/checkin`, { dateKey });
    return data;
  },
  undoCheckIn: async (id, dateKey) => {
    const { data } = await api.delete(`/habits/${id}/checkin`, {
      params: dateKey ? { dateKey } : undefined,
    });
    return data;
  },
};
