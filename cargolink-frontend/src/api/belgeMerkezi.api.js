import api from './axios';

// Merkezi belge kayıtları: sunucu, kullanıcının yetkisine göre listeyi kendisi daraltır.
export const merkeziBelgeListeAPI = (params) => api.get('/belge-merkezi', { params });
export const belgeGecmisiAPI = (belgeId) => api.get(`/belge-merkezi/${belgeId}/gecmis`);
export const surumKarsilastirAPI = (a, b) => api.get('/belge-merkezi/karsilastir', { params: { a, b } });
export const belgeSorumluAPI = (belgeId, sorumluId) => api.patch(`/belge-merkezi/${belgeId}/sorumlu`, { sorumlu_id: sorumluId });
export const sureKontroluCalistirAPI = () => api.post('/belge-merkezi/sure-kontrolu');
