import api from './axios';

export const sirketGetirAPI = () => api.get('/sirket');
export const uyeliklerimAPI = () => api.get('/sirket/uyeliklerim');
export const aktifSirketSecAPI = (sirket_id) => api.put('/sirket/aktif', { sirket_id });
export const sirketeKatilAPI = (davet_kodu) => api.post('/sirket/katil', { davet_kodu });
export const sirketGuncelleAPI = (veri) => api.put('/sirket', veri);
export const kurumsalOzetAPI = () => api.get('/sirket/ozet');
export const suruculerAPI = () => api.get('/sirket/suruculer');
export const surucuGuncelleAPI = (uyeId, veri) => api.put(`/sirket/suruculer/${uyeId}`, veri);
export const sirketTasimalariAPI = () => api.get('/sirket/tasimalar');
