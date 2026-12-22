import { useState, useEffect, useCallback } from 'react';
import { iptalDurumAPI, iptalEtAPI, iptalYanitlaAPI, iptalGeriCekAPI } from '../api/iptal.api';

const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;
const DURUM = { beklemede: 'Yanıt bekliyor', onaylandi: 'Onaylandı', reddedildi: 'Reddedildi', geri_cekildi: 'Geri çekildi' };

// İş iptali: taşıma başlamadıysa doğrudan; başladıysa karşı tarafın onayıyla. Emanet iadesi SİMÜLASYONDUR.
export default function IptalKarti({ ilanId, ilanDurum, onDegisti }) {
    const [v, setV] = useState(null);
    const [acik, setAcik] = useState(false);
    const [neden, setNeden] = useState('');
    const [iade, setIade] = useState('');
    const [yanitNotu, setYanitNotu] = useState('');
    const [islem, setIslem] = useState(false);
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');

    const yukle = useCallback(async () => {
        try { setV((await iptalDurumAPI(ilanId)).data.veri); setHata(''); }
        catch (e) { setHata(e.response?.data?.mesaj || 'İptal bilgisi alınamadı.'); }
    }, [ilanId]);
    useEffect(() => { yukle(); }, [yukle, ilanDurum]);

    const calistir = async (fn, basari) => {
        setIslem(true); setHata(''); setBilgi('');
        try {
            const r = await fn();
            setBilgi(r.data.mesaj || basari); setAcik(false); setNeden(''); setIade(''); setYanitNotu('');
            await yukle();
            onDegisti?.();
        } catch (e) { setHata(e.response?.data?.mesaj || 'İşlem başarısız.'); }
        finally { setIslem(false); }
    };

    if (!v) return hata ? <p className="text-xs text-red-500">{hata}</p> : null;
    if (v.yol === 'yok' && !v.bekleyen && v.gecmis.length === 0) return null;

    const taraf = v.taraf === 'isveren' ? 'işveren' : 'taşıyıcı';
    const iadeGerek = v.emanette_tutar !== null && v.yol === 'onayli' && v.taraf === 'isveren';
    const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-1">
                <h2 className="font-baloo font-bold text-lg text-gray-800">🛑 İş iptali</h2>
                {v.emanette_tutar !== null && <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">İADE SİMÜLASYON</span>}
            </div>

            {v.bekleyen && (
                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                    <p className="font-medium text-amber-900">{v.bekleyen.benim ? 'İptal talebiniz karşı tarafın yanıtını bekliyor' : 'Karşı taraf işi iptal etmek istiyor'}</p>
                    <p className="mt-1 text-slate-700">Neden: {v.bekleyen.neden}</p>
                    {v.bekleyen.iade_tutari !== null && <p className="text-slate-700">Emanetten işverene iade: <strong>{tl(v.bekleyen.iade_tutari)}</strong> {v.emanette_tutar !== null && `(emanet: ${tl(v.emanette_tutar)})`}</p>}
                    {v.bekleyen.yanitlayabilir ? (
                        <div className="mt-2 space-y-2">
                            <input className={input} placeholder="Not (isteğe bağlı)" maxLength={500} value={yanitNotu} onChange={(e) => setYanitNotu(e.target.value)} />
                            <div className="flex gap-2">
                                <button disabled={islem} onClick={() => calistir(() => iptalYanitlaAPI(v.bekleyen.id, { karar: 'onayla', not: yanitNotu }))}
                                    className="rounded-xl bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60">İptali onayla</button>
                                <button disabled={islem} onClick={() => calistir(() => iptalYanitlaAPI(v.bekleyen.id, { karar: 'reddet', not: yanitNotu }))}
                                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-white disabled:opacity-60">Reddet, iş devam etsin</button>
                            </div>
                        </div>
                    ) : v.bekleyen.benim && (
                        <button disabled={islem} onClick={() => calistir(() => iptalGeriCekAPI(v.bekleyen.id))} className="mt-2 text-xs font-medium underline">Talebi geri çek</button>
                    )}
                </div>
            )}

            {v.iptal_edilebilir && !acik && (
                <>
                    <p className="text-sm text-slate-600 mb-3">
                        {v.yol === 'dogrudan'
                            ? 'Taşıma henüz başlamadı: iptal hemen gerçekleşir, emanetteki ödeme tamamen iade edilir.'
                            : 'Taşıma başladı: iptal için karşı tarafın onayı gerekir.'}
                    </p>
                    <button onClick={() => setAcik(true)} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">İşi iptal et</button>
                </>
            )}

            {acik && (
                <div className="space-y-2">
                    <textarea className={input} rows={3} maxLength={500} placeholder="İptal nedeni (en az 5 karakter)" value={neden} onChange={(e) => setNeden(e.target.value)} />
                    {iadeGerek && (
                        <label className="block text-xs text-slate-600">İşverene iade edilecek tutar (₺, 0 – {v.emanette_tutar})
                            <input type="number" min="0" max={v.emanette_tutar} step="0.01" className={input} value={iade} onChange={(e) => setIade(e.target.value)} />
                        </label>
                    )}
                    {v.taraf === 'tasiyici' && v.emanette_tutar !== null && v.yol === 'onayli' && <p className="text-xs text-slate-600">Taşıyıcı iptalinde emanetteki tutar işverene tam iade edilir.</p>}
                    <div className="flex gap-2">
                        <button disabled={islem || neden.trim().length < 5 || (iadeGerek && iade === '')}
                            onClick={() => calistir(() => iptalEtAPI(ilanId, { neden, ...(iadeGerek ? { iade_tutari: Number(iade) } : {}) }))}
                            className="rounded-xl bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60">
                            {islem ? '...' : v.yol === 'dogrudan' ? 'İptal et' : 'İptal talebi gönder'}
                        </button>
                        <button onClick={() => setAcik(false)} className="text-xs underline">Vazgeç</button>
                    </div>
                    <p className="text-[11px] text-slate-400">Sabit bir ceza oranı yoktur; taraflar arasındaki anlaşma ve sözleşme geçerlidir. {taraf} olarak işlem yapıyorsunuz.</p>
                </div>
            )}

            {v.gecmis.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    {v.gecmis.map((g) => (
                        <li key={g.id}>{new Date(g.olusturma_tarihi).toLocaleDateString('tr-TR')} · {g.taraf === 'isveren' ? 'İşveren' : 'Taşıyıcı'} · {DURUM[g.durum]} · {g.neden}{g.iade_tutari !== null && ` · iade ${tl(g.iade_tutari)}`}</li>
                    ))}
                </ul>
            )}

            {bilgi && <p className="mt-2 text-xs text-emerald-700">{bilgi}</p>}
            {hata && <p className="mt-2 text-xs text-red-500">{hata}</p>}
        </div>
    );
}
