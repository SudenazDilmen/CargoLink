import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { bildirimlerGetirAPI, bildirimOkuAPI, hepsiniOkuAPI } from '../api/bildirimler.api';

const YENILEME_MS = 30000;

const gecenSure = (t) => {
    const dk = Math.floor((Date.now() - new Date(t).getTime()) / 60000);
    if (dk < 1) return 'az önce';
    if (dk < 60) return `${dk} dk önce`;
    const sa = Math.floor(dk / 60);
    if (sa < 24) return `${sa} sa önce`;
    return `${Math.floor(sa / 24)} gün önce`;
};

const TIP_IKON = {
    yeni_teklif: '📨',
    teklif_guncellendi: '✏️',
    teklif_kabul: '✅',
    teklif_red: '❌',
    is_tamamlandi: '🏁',
    degerlendirme: '⭐',
};

export default function BildirimZili() {
    const navigate = useNavigate();
    const [acik, setAcik] = useState(false);
    const [bildirimler, setBildirimler] = useState([]);
    const kapsayici = useRef(null);

    const yukle = useCallback(async () => {
        try {
            const res = await bildirimlerGetirAPI();
            setBildirimler(res.data.veri || []);
        } catch (err) {
            console.error('Bildirimler yüklenemedi:', err);
        }
    }, []);

    // İlk yükleme + 30 sn'de bir yenileme
    useEffect(() => {
        yukle();
        const zamanlayici = setInterval(yukle, YENILEME_MS);
        return () => clearInterval(zamanlayici);
    }, [yukle]);

    // Dışarı tıklayınca kapat
    useEffect(() => {
        const disariTiklama = (e) => {
            if (kapsayici.current && !kapsayici.current.contains(e.target)) setAcik(false);
        };
        document.addEventListener('mousedown', disariTiklama);
        return () => document.removeEventListener('mousedown', disariTiklama);
    }, []);

    const okunmamis = bildirimler.filter((b) => !b.okundu).length;

    const handleTikla = async (b) => {
        setAcik(false);
        if (!b.okundu) {
            setBildirimler((p) => p.map((x) => (x.id === b.id ? { ...x, okundu: true } : x)));
            try { await bildirimOkuAPI(b.id); } catch (err) { console.error(err); }
        }
        if (b.link) navigate(b.link);
    };

    const handleHepsiniOku = async () => {
        setBildirimler((p) => p.map((x) => ({ ...x, okundu: true })));
        try { await hepsiniOkuAPI(); } catch (err) { console.error(err); }
    };

    return (
        <div className="relative" ref={kapsayici}>
            <button
                onClick={() => { setAcik(!acik); if (!acik) yukle(); }}
                aria-label="Bildirimler"
                className="relative w-9 h-9 flex items-center justify-center rounded-xl hover:bg-cargo-50 transition-colors">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 11-6 0m6 0H9" />
                </svg>
                {okunmamis > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-red-500 text-white
            text-[10px] font-bold rounded-full flex items-center justify-center">
                        {okunmamis > 9 ? '9+' : okunmamis}
                    </span>
                )}
            </button>

            {acik && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-lg border border-gray-100 z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50">
                        <p className="font-baloo font-bold text-sm text-gray-800">Bildirimler</p>
                        {okunmamis > 0 && (
                            <button onClick={handleHepsiniOku}
                                className="text-xs text-cargo-500 hover:text-cargo-600 font-medium">
                                Tümünü okundu yap
                            </button>
                        )}
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                        {bildirimler.length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-10">Henüz bildiriminiz yok.</p>
                        ) : (
                            bildirimler.map((b) => (
                                <button key={b.id} onClick={() => handleTikla(b)}
                                    className={`w-full text-left flex gap-3 px-4 py-3 border-b border-gray-50 last:border-0
                    hover:bg-cargo-50 transition-colors ${b.okundu ? '' : 'bg-cargo-50/60'}`}>
                                    <span className="text-lg leading-none mt-0.5">{TIP_IKON[b.tip] || '🔔'}</span>
                                    <div className="flex-1 min-w-0">
                                        <p className={`text-xs ${b.okundu ? 'font-medium text-gray-700' : 'font-bold text-gray-900'}`}>
                                            {b.baslik}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5 leading-snug">{b.mesaj}</p>
                                        <p className="text-[10px] text-gray-400 mt-1">{gecenSure(b.tarih)}</p>
                                    </div>
                                    {!b.okundu && <span className="w-2 h-2 bg-cargo-400 rounded-full mt-1.5 flex-shrink-0" />}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
