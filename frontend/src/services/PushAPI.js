import api from './AxiosConfig';

const timeout = 5000;
export const PushAPI = {
  config: async () => (await api.get('/push/config', { timeout })).data,
  status: async (endpoint) => (await api.post('/push/status', { endpoint }, { timeout })).data,
  subscribe: async (subscription) => (await api.post('/push/subscribe', subscription, { timeout })).data,
  unsubscribe: async (endpoint) => (await api.delete('/push/subscription', { data: { endpoint }, timeout: 2000 })).data,
};
