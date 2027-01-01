import { useState, useEffect, useCallback } from 'react';
import { konusmalarAPI } from '../api/mesajlar.api';
import Sohbet from './Sohbet';

const YENILEME_MS = 5000;

// İlan detayında gösterilen mesajlaşma kartı.
//  - isverenMi: ilanına teklif veren taşıyıcıların listesi, birine tıklanınca sohbet açılır
//  - taşıyıcı: doğrudan ilan sahibiyle sohbet
export default function IlanSohbeti({ ilanId, isverenMi = false, karsiAd = 'İlan sahibi' }) {
    const [konusmalar, setKonusmalar] = useState([]);
    const [secili, setSecili] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(isverenMi);

    const listeYukle = useCallback(async () => {
        if (!isverenMi) return;
        try {
            const res = await konusmalarAPI(ilanId);
            setKonusmalar(res.data.veri || []);
        } catch {
            /* liste yenilenemezse mevcut görünüm kalsın */
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId, isverenMi]);

    useEffect(() => {
        listeYukle();
        if (!isverenMi) return undefined;
        const zamanlayici = setInterval(() => { if (!document.hidden) listeYukle(); }, YENILEME_MS * 2);
        return () => clearInterval(zamanlayici);
    }, [listeYukle, isverenMi]);

    const toplamOkunmamis = konusmalar.reduce((s, k) => s + k.okunmamis, 0);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
                <h2 className="font-baloo font-bold text-lg text-gray-800">💬 Mesajlar</h2>
                {isverenMi && !secili && toplamOkunmamis > 0 && (
                    <span className="text-[11px] bg-red-700 text-white px-2 py-0.5 rounded-full font-medium">
                        {toplamOkunmamis} yeni
                    </span>
                )}
            </div>

            {!isverenMi ? (
                <Sohbet ilanId={ilanId} karsiAd={karsiAd} />
            ) : secili ? (
                <Sohbet
                    ilanId={ilanId}
                    karsiId={secili.tasiyici.id}
                    karsiAd={`${secili.tasiyici.ad} ${secili.tasiyici.soyad}`}
                    kapat={() => { setSecili(null); listeYukle(); }}
                />
            ) : yukleniyor ? (
                <p className="text-sm text-slate-600 text-center py-6">Yükleniyor...</p>
            ) : konusmalar.length === 0 ? (
                <p className="text-sm text-slate-600 text-center py-6">Teklif veren taşıyıcı olunca burada mesajlaşabilirsiniz.</p>
            ) : (
                <div className="space-y-2">
                    {konusmalar.map((k) => (
                        <button key={k.tasiyici.id} onClick={() => setSecili(k)}
                            className="w-full text-left flex items-center justify-between gap-3 p-3 bg-slate-50 hover:bg-slate-200 hover:border-slate-500 border border-slate-200 rounded-xl transition-colors">
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-gray-800">{k.tasiyici.ad} {k.tasiyici.soyad}</p>
                                <p className="text-xs text-slate-600 truncate">{k.son_mesaj || 'Henüz mesaj yok'}</p>
                            </div>
                            {k.okunmamis > 0 && (
                                <span className="flex-shrink-0 text-[11px] bg-red-700 text-white px-2 py-0.5 rounded-full font-medium">
                                    {k.okunmamis}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
