import api from './axios';

export const iptalDurumAPI = (ilanId) => api.get(`/iptal/ilan/${ilanId}`);
export const iptalEtAPI = (ilanId, veri) => api.post(`/iptal/ilan/${ilanId}`, veri);
export const iptalYanitlaAPI = (talepId, veri) => api.patch(`/iptal/talep/${talepId}/yanit`, veri);
export const iptalGeriCekAPI = (talepId) => api.delete(`/iptal/talep/${talepId}`);
