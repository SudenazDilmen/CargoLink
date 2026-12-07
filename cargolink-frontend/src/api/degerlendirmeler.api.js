import api from './axios';

export const degerlendirmeOlusturAPI = (data) => api.post('/degerlendirmeler', data);
export const benimDegerlendirmemAPI = (ilanId) => api.get(`/degerlendirmeler/ilan/${ilanId}/benim`);
export const kullaniciDegerlendirmeleriAPI = (kullaniciId) => api.get(`/degerlendirmeler/kullanici/${kullaniciId}`);
