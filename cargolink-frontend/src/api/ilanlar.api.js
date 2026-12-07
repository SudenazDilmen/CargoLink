import api from './axios';

export const ilanlarGetirAPI = () => api.get('/jobs');
export const ilanDetayAPI = (id) => api.get(`/jobs/${id}`);
export const ilanOlusturAPI = (data) => api.post('/jobs', data);
export const benimIlanlarimAPI = () => api.get('/jobs/benim');
export const ilanSilAPI = (id) => api.delete(`/jobs/${id}`);
export const ilanTamamlaAPI = (id) => api.patch(`/jobs/${id}/tamamla`);
