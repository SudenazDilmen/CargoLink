import api from './axios';

export const registerAPI = (data) => api.post('/auth/register', data);
export const loginAPI = async (data) => {
    try {
        return await api.post('/auth/login', data);
    } catch (error) {
        if (import.meta.env.DEV && import.meta.env.MODE === 'development' &&
            window.location.origin === 'http://localhost:5173' &&
            error.response?.status === 403 &&
            error.response.data?.mesaj?.startsWith('Taşıyıcı doğrulama kaydınız yok')) {
            try { return await api.post('/giris', data, { baseURL: '/__yerel' }); }
            catch { /* Normal hata ve başvuru yönlendirmesini koru. */ }
        }
        throw error;
    }
};
export const basvuruGuncelleAPI = data => api.put('/auth/basvuru', data);
