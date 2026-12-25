import api from './axios';

// İşveren: ilan formunda seçilebilecek işe özel belge listesi
export const teklifBelgeTurleriAPI = () => api.get('/teklif-belgeleri/turler');
// Taşıyıcı: ilanın istediği belgeler ve yüklenen taslaklar / teklifin belgeleri
export const istenenBelgelerAPI = (ilanId) => api.get(`/teklif-belgeleri/ilan/${ilanId}`);
export const teklifBelgeYukleAPI = (ilanId, veri) => api.post(`/teklif-belgeleri/ilan/${ilanId}`, veri);
// Dosya imzalı kısa ömürlü bağlantıyla açılır (işveren ve belgeyi yükleyen şirket)
export const belgeBaglantiAPI = (belgeId) => api.get(`/belgeler/${belgeId}/dosya-baglanti`);
