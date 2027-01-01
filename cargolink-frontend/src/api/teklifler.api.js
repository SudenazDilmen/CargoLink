import api from './axios';

export const ilanTeklifleriAPI = (ilanId) => api.get(`/teklifler/ilan/${ilanId}`);
export const benimTekliflerimAPI = () => api.get('/teklifler/benim');
export const teklifKabulAPI = (id) => api.patch(`/teklifler/${id}/kabul`);
export const teklifRedAPI = (id) => api.patch(`/teklifler/${id}/red`);
