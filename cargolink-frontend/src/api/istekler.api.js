import api from './axios';

// İşveren: taşıyıcıya doğrudan iş isteği gönderir, gönderdiklerini listeler
export const istekGonderAPI = (veri) => api.post('/istekler', veri);
export const gonderilenIsteklerAPI = () => api.get('/istekler/gonderilen');

// Taşıyıcı: işverenlerden gelen istekler; kabul / red
export const gelenIsteklerAPI = () => api.get('/istekler/gelen');
export const istekKabulAPI = (teklifId) => api.post(`/istekler/${teklifId}/kabul`);
export const istekRedAPI = (teklifId) => api.post(`/istekler/${teklifId}/red`);

// Her iki taraf: istek detayı (iş bilgileri, yüklenen belgeler)
export const istekDetayAPI = (ilanId) => api.get(`/istekler/detay/${ilanId}`);
