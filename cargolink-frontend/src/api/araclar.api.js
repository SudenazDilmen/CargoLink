import api from './axios';

export const araclarAPI = () => api.get('/araclar');
export const aracEkleAPI = (veri) => api.post('/araclar', veri);
export const aracGuncelleAPI = (id, veri) => api.put(`/araclar/${id}`, veri);
export const ilanAtamaAPI = (ilanId) => api.get(`/araclar/ilan/${ilanId}`);
export const aracAtaAPI = (ilanId, arac_id) => api.post(`/araclar/ilan/${ilanId}/ata`, { arac_id });
export const surucuAtaAPI = (ilanId, surucu_id) => api.post(`/araclar/ilan/${ilanId}/surucu`, { surucu_id });
export const gorevlerimAPI = () => api.get('/araclar/gorevlerim');
