import api from './axios';

export const teklifVerAPI = (data) => api.post('/teklifler', data);
export const teklifGuncelleAPI = (id, data) => api.put(`/teklifler/${id}`, data);
export const ilanTeklifleriAPI = (ilanId) => api.get(`/teklifler/ilan/${ilanId}`);
export const benimTekliflerimAPI = () => api.get('/teklifler/benim');
export const teklifKabulAPI = (id) => api.patch(`/teklifler/${id}/kabul`);
export const teklifRedAPI = (id) => api.patch(`/teklifler/${id}/red`);
