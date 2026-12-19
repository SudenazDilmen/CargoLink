import api from './axios';

export const profilGetirAPI = () => api.get('/profil');
export const profilGuncelleAPI = (data) => api.put('/profil', data);
