import api from './AxiosConfig';

export const GoalAPI = {
  getGoals: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== '' && value !== 'All'
      )
    );
    const { data } = await api.get('/goals', { params: cleanParams });
    return data;
  },
  createGoal: async (payload) => {
    const { data } = await api.post('/goals', payload);
    return data;
  },
  updateGoal: async (id, payload) => {
    const { data } = await api.put(`/goals/${id}`, payload);
    return data;
  },
  deleteGoal: async (id) => {
    const { data } = await api.delete(`/goals/${id}`);
    return data;
  },
};
