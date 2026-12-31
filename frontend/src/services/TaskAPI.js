import api from './AxiosConfig';
import { format } from 'date-fns';
const todayKey = () => format(new Date(), 'yyyy-MM-dd');

export const TaskAPI = {
  getTasks: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries({ dateKey: todayKey(), ...params }).filter(
        ([, value]) => value !== undefined && value !== '' && value !== 'All' && value !== false
      )
    );
    const { data } = await api.get('/tasks', { params: cleanParams });
    return data;
  },
  createTask: async (payload) => {
    const { data } = await api.post('/tasks', { ...payload, dateKey: todayKey() });
    return data;
  },
  updateTask: async (id, payload) => {
    const { data } = await api.put(`/tasks/${id}`, { ...payload, dateKey: todayKey() });
    return data;
  },
  stopRepeatSeries: async (id) => {
    const { data } = await api.patch(`/tasks/repeat-series/${id}/stop`);
    return data;
  },
  deleteTask: async (id) => {
    const { data } = await api.delete(`/tasks/${id}`);
    return data;
  },
};
