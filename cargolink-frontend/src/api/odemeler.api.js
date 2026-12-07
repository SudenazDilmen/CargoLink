import api from './axios';

// SİMÜLASYON: gerçek para hareketi yoktur, yalnızca emanet durumu takip edilir.
export const odemeDurumAPI = (ilanId) => api.get(`/odemeler/ilan/${ilanId}`);
export const emanteAlAPI = (ilanId) => api.post(`/odemeler/ilan/${ilanId}/emanet`);
export const serbestBirakAPI = (ilanId) => api.patch(`/odemeler/ilan/${ilanId}/serbest-birak`);
