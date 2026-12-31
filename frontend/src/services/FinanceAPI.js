import api from './AxiosConfig';

const createEditableAPI = (base, ownerId) => ({
  get: async (month, page = 1) => (await api.get(base, { params: { month, page, ...(ownerId ? { ownerId } : {}) } })).data,
  createExpense: async data => (await api.post(base + '/expenses', data)).data,
  updateExpense: async (id, data) => (await api.put(base + '/expenses/' + id, data)).data,
  deleteExpense: async id => (await api.delete(base + '/expenses/' + id)).data,
  setBudget: async (month, amountPaise) => (await api.put(base + '/budgets/' + month, { amountPaise })).data,
  deleteBudget: async month => (await api.delete(base + '/budgets/' + month)).data,
  createGoal: async data => (await api.post(base + '/goals', data)).data,
  updateGoal: async (id, data) => (await api.put(base + '/goals/' + id, data)).data,
  contribute: async (id, data) => (await api.post(base + '/goals/' + id + '/contributions', data)).data,
  deleteGoal: async id => (await api.delete(base + '/goals/' + id)).data,
});

export const FinanceAPI = createEditableAPI('/finance');
// Owner of writes is always resolved by the authenticated backend.
export const PersonalFinanceAPI = createEditableAPI('/finance/personal');
// No mutation methods are exposed when reading a partner's personal tracker.
export const PartnerFinanceAPI = {
  get: async (month, page = 1, ownerId) => (await api.get('/finance/personal', { params: { month, page, ownerId } })).data,
};
