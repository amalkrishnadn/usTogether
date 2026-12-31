import api from './AxiosConfig';
export const FinanceAPI = {
  get: async (month, page = 1) => (await api.get('/finance', { params: { month, page } })).data,
  createExpense: async data => (await api.post('/finance/expenses', data)).data,
  updateExpense: async (id, data) => (await api.put('/finance/expenses/' + id, data)).data,
  deleteExpense: async id => (await api.delete('/finance/expenses/' + id)).data,
  setBudget: async (month, amountPaise) => (await api.put('/finance/budgets/' + month, { amountPaise })).data,
  deleteBudget: async month => (await api.delete('/finance/budgets/' + month)).data,
  createGoal: async data => (await api.post('/finance/goals', data)).data,
  updateGoal: async (id, data) => (await api.put('/finance/goals/' + id, data)).data,
  contribute: async (id, data) => (await api.post('/finance/goals/' + id + '/contributions', data)).data,
  deleteGoal: async id => (await api.delete('/finance/goals/' + id)).data,
};
