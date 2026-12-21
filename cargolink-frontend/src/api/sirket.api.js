import api from './axios';

export const sirketGetirAPI = () => api.get('/sirket');
export const sirketGuncelleAPI = (veri) => api.put('/sirket', veri);
