import { useState, useEffect, useRef, useCallback } from 'react';
import { mesajlarAPI, mesajGonderAPI } from '../api/mesajlar.api';

const MAKS = 1000;
const YENILEME_MS = 5000;

const saat = (t) =>
    new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Tek bir konuşmanın mesaj kutusu
export default function Sohbet({ ilanId, karsiId, karsiAd, kapat }) {
    const [mesajlar, setMesajlar] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [metin, setMetin] = useState('');
    const [gonderiliyor, setGonderiliyor] = useState(false);
    const [hata, setHata] = useState('');
    const kutu = useRef(null);
    const sonSayi = useRef(0);

    const yukle = useCallback(async () => {
        try {
            const res = await mesajlarAPI(ilanId, karsiId);
            setMesajlar(res.data.veri || []);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Mesajlar yüklenemedi.');
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId, karsiId]);

    useEffect(() => {
        setYukleniyor(true);
        sonSayi.current = 0;
        yukle();
        const zamanlayici = setInterval(() => {
            if (!document.hidden) yukle();
        }, YENILEME_MS);
        return () => clearInterval(zamanlayici);
    }, [yukle]);

    // Yalnızca yeni mesaj gelince kutuyu en alta kaydır (sayfayı değil)
    useEffect(() => {
        if (mesajlar.length !== sonSayi.current && kutu.current) {
            kutu.current.scrollTop = kutu.current.scrollHeight;
        }
        sonSayi.current = mesajlar.length;
    }, [mesajlar]);

    const gonder = async (e) => {
        e.preventDefault();
        const temiz = metin.trim();
        if (!temiz || gonderiliyor) return;
        setGonderiliyor(true);
        try {
            const res = await mesajGonderAPI(ilanId, temiz, karsiId);
            setMesajlar((p) => [...p, res.data.veri]);
            setMetin('');
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Mesaj gönderilemedi.');
        } finally {
            setGonderiliyor(false);
        }
    };

    return (
        <div>
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-800">💬 {karsiAd}</p>
                {kapat && (
                    <button onClick={kapat} className="text-xs text-slate-800 hover:text-slate-950 hover:underline font-medium">
                        ← Konuşmalar
                    </button>
                )}
            </div>

            <div ref={kutu} className="h-72 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                {yukleniyor ? (
                    <p className="text-xs text-slate-600 text-center py-6">Yükleniyor...</p>
                ) : mesajlar.length === 0 ? (
                    <p className="text-xs text-slate-600 text-center py-6">Henüz mesaj yok. İlk mesajı siz yazın.</p>
                ) : (
                    mesajlar.map((m) => (
                        <div key={m.id} className={`flex ${m.benim ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm break-words whitespace-pre-wrap
                ${m.benim ? 'bg-slate-950 text-white rounded-br-sm' : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm'}`}>
                                {m.mesaj_metni}
                                <p className={`text-[10px] mt-1 ${m.benim ? 'text-slate-200' : 'text-slate-600'}`}>
                                    {saat(m.gonderim_tarihi)}{m.benim && m.okundu ? ' · ✓ Okundu' : ''}
                                </p>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {hata && <p className="text-xs text-red-500 mt-2">{hata}</p>}

            <form onSubmit={gonder} className="flex gap-2 mt-3">
                <input
                    value={metin}
                    onChange={(e) => setMetin(e.target.value)}
                    maxLength={MAKS}
                    placeholder="Mesajınızı yazın..."
                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
                />
                <button type="submit" disabled={gonderiliyor || !metin.trim()}
                    className="bg-slate-950 enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-50 text-white text-sm px-4 py-2 rounded-xl font-medium transition-colors">
                    Gönder
                </button>
            </form>
        </div>
    );
}
