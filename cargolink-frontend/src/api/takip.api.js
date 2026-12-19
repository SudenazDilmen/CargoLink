import api from './axios';

export const takipDurumAPI = (ilanId) => api.get(`/takip/ilan/${ilanId}`);
export const konumGonderAPI = (ilanId, enlem, boylam) =>
    api.post(`/takip/ilan/${ilanId}/konum`, { enlem, boylam });
export const asamaIlerletAPI = (ilanId) => api.post(`/takip/ilan/${ilanId}/asama`);
