import api from './axios';

export const bildirimlerGetirAPI = () => api.get('/bildirimler');
export const bildirimOkuAPI = (id) => api.patch(`/bildirimler/${id}/oku`);
export const hepsiniOkuAPI = () => api.patch('/bildirimler/hepsini-oku');