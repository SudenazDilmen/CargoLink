import api from './axios';

// İşveren: taşıyıcıyı incele (bilgi, geçmiş işler, araçlar, fotoğraflar)
export const tasiyiciIncelemeAPI = (sirketId) => api.get(`/tasiyici-profil/${sirketId}`);
// Fotoğraf için kısa ömürlü imzalı bağlantı (işveren, admin ve aracın şirketi)
export const aracFotoBaglantiAPI = (fotoId) => api.get(`/tasiyici-profil/foto/${fotoId}/baglanti`);
// Taşıyıcı: araç fotoğrafı yönetimi
export const aracFotoYukleAPI = (aracId, icerik_base64) => api.post(`/araclar/${aracId}/fotograf`, { icerik_base64 });
export const aracFotoSilAPI = (aracId, fotoId) => api.delete(`/araclar/${aracId}/fotograf/${fotoId}`);
