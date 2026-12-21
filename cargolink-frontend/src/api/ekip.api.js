import api from './axios';

export const davetOnizlemeAPI = (kod) => api.get(`/davet/${encodeURIComponent(kod)}`);
export const davetlerAPI = () => api.get('/sirket/davetler');
export const davetOlusturAPI = (rol) => api.post('/sirket/davetler', { rol });
export const davetIptalAPI = (id) => api.delete(`/sirket/davetler/${id}`);
export const uyeGuncelleAPI = (id, veri) => api.put(`/sirket/uyeler/${id}`, veri);
