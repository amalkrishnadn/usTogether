import api from './AxiosConfig';

export const DashboardAPI = {
  getOverview: async (dateKey) => {
    const { data } = await api.get('/dashboard', {
      params: dateKey ? { dateKey } : undefined,
    });
    return data;
  },
  getWeeklyReport: async (dateKey) => {
    const { data } = await api.get('/dashboard/weekly-report', {
      params: dateKey ? { dateKey } : undefined,
    });
    return data;
  },
};
