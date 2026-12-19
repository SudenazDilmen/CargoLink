import api from './axios';

export const profilBelgeListeAPI = () => api.get('/tasiyici-belgeleri');
export const profilBelgeYukleAPI = (veri) => api.post('/tasiyici-belgeleri', veri);
export const profilBelgeDosyaAPI = (belgeId) => api.get(`/tasiyici-belgeleri/${belgeId}/dosya`, { responseType: 'blob' });
export const adminProfilBelgeListeAPI = (durum) => api.get('/tasiyici-belgeleri/admin', { params: durum ? { durum } : {} });
export const profilBelgeKararAPI = (belgeId, karar, aciklama) => api.patch(`/tasiyici-belgeleri/${belgeId}/karar`, { karar, aciklama });
