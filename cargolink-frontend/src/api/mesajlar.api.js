import api from './axios';

export const takipMesajlariAPI = id => api.get('/filo/gorusme/'+id+'/mesajlar');
export const takipGonderAPI = (id,mesaj_metni,takip) =>
    api.post('/filo/gorusme/'+id+'/mesajlar',{mesaj_metni,takip});

// İlan sahibi: ilanına teklif veren taşıyıcılarla konuşmalar (son mesaj + okunmamış sayısı)
export const konusmalarAPI = (ilanId) => api.get(`/mesajlar/ilan/${ilanId}/konusmalar`);

// Sohbet mesajları. İşveren için karsiId (taşıyıcı) gerekir, taşıyıcı için gerekmez.
export const mesajlarAPI = (ilanId, karsiId) =>
    api.get(`/mesajlar/ilan/${ilanId}`, { params: karsiId ? { karsi: karsiId } : {} });

export const mesajGonderAPI = (ilanId, mesaj_metni, aliciId) =>
    api.post(`/mesajlar/ilan/${ilanId}`, { mesaj_metni, ...(aliciId ? { alici_id: aliciId } : {}) });
