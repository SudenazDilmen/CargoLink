import api from './axios';

export const belgeListeAPI = (ilanId) => api.get(`/belgeler/ilan/${ilanId}`);
export const belgeYukleAPI = (ilanId, veri) => api.post(`/belgeler/ilan/${ilanId}`, veri);
export const tasimaTuruAPI = (ilanId, uluslararasi) => api.patch(`/belgeler/ilan/${ilanId}/tasima-turu`, { uluslararasi });
export const belgeDosyaAPI = (belgeId) => api.get(`/belgeler/${belgeId}/dosya`, { responseType: 'blob' });
export const adminBelgeListeAPI = (durum) => api.get('/belgeler/admin', { params: durum ? { durum } : {} });
export const belgeKararAPI = (belgeId, karar, aciklama) => api.patch(`/belgeler/${belgeId}/karar`, { karar, aciklama });
export const eksikBildirAPI = (ilanId) => api.post(`/belgeler/ilan/${ilanId}/eksik-bildir`);
