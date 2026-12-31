import api from './AxiosConfig';

export const RecapAPI = {
  async getWeeklyRecap(signal) {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { data } = await api.get('/recap', { params: { timeZone }, signal });
    return data;
  },
};
