import { belgeDosyaAPI } from '../api/belgeler.api';
import { profilBelgeDosyaAPI } from '../api/tasiyiciBelgeler.api';

// Yetkili isteği (token ile) blob olarak alıp yeni sekmede açar
export async function belgeAc(belgeId, kapsam = 'ilan') {
    const res = kapsam === 'profil' ? await profilBelgeDosyaAPI(belgeId) : await belgeDosyaAPI(belgeId);
    const url = URL.createObjectURL(res.data);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export const DURUM_ETIKET = {
    eksik: { yazi: 'Eksik', sinif: 'bg-red-100 text-red-800' },
    yuklenmedi: { yazi: 'Yüklenmedi', sinif: 'bg-slate-100 text-slate-600' },
    beklemede: { yazi: 'Beklemede', sinif: 'bg-amber-100 text-amber-900' },
    onaylandi: { yazi: 'Onaylandı', sinif: 'bg-emerald-100 text-emerald-800' },
    reddedildi: { yazi: 'Reddedildi', sinif: 'bg-red-100 text-red-800' },
    suresi_dolmus: { yazi: 'Süresi dolmuş', sinif: 'bg-red-100 text-red-800' },
};

export const dosyaOku = (dosya) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Dosya okunamadı.'));
    r.readAsDataURL(dosya);
});

// OCR: tesseract.js CDN'den yalnızca görseller için, tarayıcıda çalışır (OCR için dosya sunucuya gönderilmez).
let tesseractYuklenen = null;
function tesseractYukle() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!tesseractYuklenen) {
        tesseractYuklenen = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
            s.onload = () => resolve(window.Tesseract);
            s.onerror = () => { tesseractYuklenen = null; reject(new Error('OCR kütüphanesi yüklenemedi.')); };
            document.head.appendChild(s);
        });
    }
    return tesseractYuklenen;
}

export async function ocrOku(dosya) {
    if (!dosya.type.startsWith('image/')) return null;
    const T = await tesseractYukle();
    const sonuc = await T.recognize(dosya, 'tur+eng');
    return sonuc.data.text || '';
}
