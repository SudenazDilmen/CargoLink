import api from './axios';

// Herkese açık ilan yoktur; iş, işverenin taşıyıcıya gönderdiği istekle (api/istekler.api.js) başlar.
// Bu uçlar kabul edilmiş/yürüyen işin ayrıntı ve tamamlama ekranı içindir.
export const ilanDetayAPI = (id) => api.get(`/jobs/${id}`);
export const ilanSilAPI = (id) => api.delete(`/jobs/${id}`);
export const ilanTamamlaAPI = (id) => api.patch(`/jobs/${id}/tamamla`);
