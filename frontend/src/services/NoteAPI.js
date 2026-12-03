import api from './AxiosConfig';

export const NoteAPI = {
  getNotes: async () => {
    const { data } = await api.get('/notes');
    return data;
  },
  createNote: async (payload) => {
    const { data } = await api.post('/notes', payload);
    return data;
  },
  updateNote: async (id, payload) => {
    const { data } = await api.put(`/notes/${id}`, payload);
    return data;
  },
  deleteNote: async (id) => {
    const { data } = await api.delete(`/notes/${id}`);
    return data;
  },
};
