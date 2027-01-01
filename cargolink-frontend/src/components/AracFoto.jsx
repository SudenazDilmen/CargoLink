import { useState, useEffect } from 'react';
import { aracFotoBaglantiAPI } from '../api/tasiyiciProfil.api';

// Araç fotoğrafı: kısa ömürlü imzalı bağlantıyla yüklenir (dosya herkese açık değildir)
export default function AracFoto({ id, onSil, className = 'h-24 w-32' }) {
    const [url, setUrl] = useState('');
    const [hata, setHata] = useState(false);
    useEffect(() => {
        let iptal = false;
        aracFotoBaglantiAPI(id).then((r) => { if (!iptal) setUrl(r.data.veri.url); }).catch(() => { if (!iptal) setHata(true); });
        return () => { iptal = true; };
    }, [id]);
    return (
        <div className={`relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 ${className}`}>
            {url && <img src={url} alt="Araç fotoğrafı" className="h-full w-full object-cover" loading="lazy" onError={() => setHata(true)} />}
            {!url && !hata && <span className="flex h-full items-center justify-center text-[10px] text-slate-400">Yükleniyor…</span>}
            {hata && <span className="flex h-full items-center justify-center px-1 text-center text-[10px] text-slate-500">Fotoğraf açılamadı</span>}
            {onSil && <button type="button" onClick={onSil} aria-label="Fotoğrafı sil" className="absolute right-1 top-1 rounded-full bg-slate-950/80 px-1.5 text-xs text-white hover:bg-red-700">×</button>}
        </div>
    );
}
