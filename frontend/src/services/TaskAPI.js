import api from './AxiosConfig';

export const TaskAPI = {
  getTasks: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== '' && value !== 'All' && value !== false
      )
    );
    const { data } = await api.get('/tasks', { params: cleanParams });
    return data;
  },
  createTask: async (payload) => {
    const { data } = await api.post('/tasks', payload);
    return data;
  },
  updateTask: async (id, payload) => {
    const { data } = await api.put(`/tasks/${id}`, payload);
    return data;
  },
  deleteTask: async (id) => {
    const { data } = await api.delete(`/tasks/${id}`);
    return data;
  },
};
