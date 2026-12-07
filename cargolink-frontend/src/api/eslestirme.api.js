import api from './axios';

// İşveren
export const uygunTasiyicilarAPI = (ilanId) => api.get(`/eslestirme/ilan/${ilanId}/tasiyicilar`);
export const davetGonderAPI = (ilanId, tasiyiciId) => api.post(`/eslestirme/ilan/${ilanId}/davet/${tasiyiciId}`);

// Taşıyıcı
export const banaUygunIlanlarAPI = () => api.get('/eslestirme/bana-uygun-ilanlar');
export const konumGetirAPI = () => api.get('/eslestirme/konum');
export const konumGuncelleAPI = (sehir) => api.post('/eslestirme/konum', { sehir });

// Rota / mesafe (herkese açık)
export const sehirlerAPI = () => api.get('/rota/sehirler');
export const mesafeAPI = (cikis, varis) => api.get('/rota/mesafe', { params: { cikis, varis } });
