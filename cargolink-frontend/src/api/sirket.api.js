import api from './axios';

export const sirketGetirAPI = () => api.get('/sirket');
export const uyeliklerimAPI = () => api.get('/sirket/uyeliklerim');
export const aktifSirketSecAPI = (sirket_id) => api.put('/sirket/aktif', { sirket_id });
export const sirketeKatilAPI = (davet_kodu) => api.post('/sirket/katil', { davet_kodu });
export const sirketGuncelleAPI = (veri) => api.put('/sirket', veri);
