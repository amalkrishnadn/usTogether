import api from './AxiosConfig';
import { format } from 'date-fns';

export const NotificationAPI = {
  getNotifications: async () => {
    const { data } = await api.get('/notifications', { params: { dateKey: format(new Date(), 'yyyy-MM-dd') } });
    return data;
  },
  markAsRead: async (id) => {
    const { data } = await api.put(`/notifications/${id}/read`);
    return data;
  },
  markSectionRead: async (section) => {
    const { data } = await api.put('/notifications/read-section', { section });
    return data;
  },
  markAllAsRead: async () => {
    const { data } = await api.put('/notifications/read-all');
    return data;
  },
  deleteNotification: async (id) => {
    const { data } = await api.delete(`/notifications/${id}`);
    return data;
  },
};
