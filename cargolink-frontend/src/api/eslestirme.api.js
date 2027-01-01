import api from './axios';

// İşveren: çıkış/varış/tarih filtresiyle taşıyıcı arama (filtresiz çağrı tüm taşıyıcıları döner)
export const tasiyiciAraAPI = (params) => api.get('/eslestirme/tasiyicilar', { params });

// Taşıyıcı
export const konumGetirAPI = () => api.get('/eslestirme/konum');
export const konumGuncelleAPI = (sehir) => api.post('/eslestirme/konum', { sehir });

// Rota / mesafe (herkese açık)
export const sehirlerAPI = () => api.get('/rota/sehirler');
export const mesafeAPI = (cikis, varis) => api.get('/rota/mesafe', { params: { cikis, varis } });
