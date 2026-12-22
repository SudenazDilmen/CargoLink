import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001/api',   // canlıda VITE_API_URL ile verilir
    headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use(
    (res) => res,
    (err) => {
        // Oturum süresi doldu/iptal edildi → girişe yönlendir. Giriş denemesindeki 401 (yanlış şifre) bu değildir; mesaj sayfada gösterilir.
        if (err.response?.status === 401 && !String(err.config?.url || '').includes('/auth/login')) {
            localStorage.removeItem('token');
            localStorage.removeItem('kullanici');
            window.location.href = '/giris';
        }
        return Promise.reject(err);
    }
);

export default api;