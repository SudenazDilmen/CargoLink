import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5001/api',
    headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (import.meta.env.DEV && token?.startsWith('yerel-') && !config.url.startsWith('/auth/')) {
        config.baseURL = '/__yerel';
    }
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use(
    (res) => res,
    (err) => {
        if (err.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('kullanici');
            window.location.href = '/giris';
        }
        return Promise.reject(err);
    }
);

export default api;
