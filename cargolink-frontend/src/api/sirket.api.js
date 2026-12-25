import api from './axios';

export const sirketGetirAPI = () => api.get('/sirket');
export const uyeliklerimAPI = () => api.get('/sirket/uyeliklerim');
export const aktifSirketSecAPI = (sirket_id) => api.put('/sirket/aktif', { sirket_id });
export const sirketGuncelleAPI = (veri) => api.put('/sirket', veri);
export const kurumsalOzetAPI = () => api.get('/sirket/ozet');
export const sirketTasimalariAPI = () => api.get('/sirket/tasimalar');
