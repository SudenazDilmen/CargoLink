import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import { adminBelgeListeAPI, belgeKararAPI } from '../api/belgeler.api';
import { adminProfilBelgeListeAPI, profilBelgeKararAPI } from '../api/tasiyiciBelgeler.api';
import { belgeAc, DURUM_ETIKET } from '../utils/belgeYardimci';

const SEKMELER = [
    { id: 'beklemede', yazi: 'Bekleyenler' },
    { id: 'onaylandi', yazi: 'Onaylananlar' },
    { id: 'reddedildi', yazi: 'Reddedilenler' },
    { id: '', yazi: 'Tümü' },
];

export default function AdminBelgelerPage() {
    const [kapsam, setKapsam] = useState('profil');
    const [sekme, setSekme] = useState('beklemede');
    const [belgeler, setBelgeler] = useState([]);
    const [hata, setHata] = useState('');
    const [redId, setRedId] = useState(null);
    const [redNeden, setRedNeden] = useState('');

    const yukle = useCallback(async () => {
        try {
            const res = kapsam === 'profil' ? await adminProfilBelgeListeAPI(sekme) : await adminBelgeListeAPI(sekme);
            setBelgeler(res.data.veri);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Belgeler alınamadı.');
        }
    }, [sekme, kapsam]);

    useEffect(() => { yukle(); }, [yukle]);

    const karar = async (id, k, aciklama) => {
        try {
            if (kapsam === 'profil') await profilBelgeKararAPI(id, k, aciklama);
            else await belgeKararAPI(id, k, aciklama);
            setRedId(null);
            setRedNeden('');
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'İşlem başarısız.');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <h1 className="font-baloo text-2xl font-bold text-slate-950">Belge İnceleme</h1>
                <p className="mb-5 text-sm text-slate-500">
                    Yüklenen taşıma belgelerini inceleyin. Otomatik ön kontrol yalnızca yardımcı bilgidir; nihai karar sizindir.
                </p>

                <div className="mb-4 flex gap-2 border-b border-slate-200 pb-3">
                    <button onClick={() => setKapsam('profil')} className={`rounded-xl px-4 py-2 text-sm font-medium ${kapsam === 'profil' ? 'bg-emerald-700 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>Kalıcı belgeler (şirket · araç · sürücü)</button>
                    <button onClick={() => setKapsam('ilan')} className={`rounded-xl px-4 py-2 text-sm font-medium ${kapsam === 'ilan' ? 'bg-emerald-700 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>İşe özel evraklar</button>
                </div>
                <p className="mb-3 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900">
                    İnceleme ipucu: belgedeki barkod/doğrulama kodunu e-Devlet belge doğrulama ile, sigorta ve muayeneyi ilgili kurumun sorgulama sayfasıyla teyit edin.
                    Sistem sahte belgeyi otomatik kesin olarak tespit edemez; bu yüzden nihai karar sizindir.
                </p>

                <div className="mb-4 flex gap-2">
                    {SEKMELER.map((s) => (
                        <button key={s.id} onClick={() => setSekme(s.id)}
                            className={`rounded-xl px-4 py-2 text-sm font-medium ${sekme === s.id ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>
                            {s.yazi}
                        </button>
                    ))}
                </div>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {belgeler.length === 0 && !hata && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Bu listede belge yok.</p>}

                <div className="space-y-3">
                    {belgeler.map((b) => {
                        const d = DURUM_ETIKET[b.durum];
                        const k = b.on_kontrol;
                        return (
                            <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="font-semibold text-slate-950">{b.etiket}</p>
                                        <p className="text-sm text-slate-600">{b.ilan ? `${b.ilan.baslik} · ${b.ilan.cikis_sehri} → ${b.ilan.varis_sehri}` : `${b.sirket?.tur === 'kurumsal' ? `🏭 ${b.sirket.unvan} · VKN ${b.sirket.vergi_no ?? '-'}` : 'Taşıyıcı profili'}${b.plaka ? ' · Plaka ' + b.plaka : ''}`}</p>
                                        <p className="text-xs text-slate-400">
                                            {b.yukleyen} ({b.yukleyen_rol === 'isveren' ? 'İşveren' : 'Taşıyıcı'}) · {new Date(b.yuklenme_tarihi).toLocaleString('tr-TR')} · {b.dosya_adi}
                                        </p>
                                        {b.gecerlilik_tarihi && (
                                            <p className={`text-xs ${b.gecerlilik_durumu === 'dolmus' ? 'text-red-600' : 'text-slate-500'}`}>
                                                Son geçerlilik: {new Date(b.gecerlilik_tarihi).toLocaleDateString('tr-TR')}
                                                {b.gecerlilik_durumu === 'dolmus' && ' (süresi dolmuş)'}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d.sinif}`}>{d.yazi}</span>
                                        <button onClick={() => belgeAc(b.id, kapsam).catch(() => setHata('Dosya açılamadı.'))}
                                            className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50">Belgeyi aç</button>
                                    </div>
                                </div>

                                {k && (
                                    <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                                        <p className="font-semibold text-slate-700">🤖 Otomatik ön kontrol {k.ocr_yapildi ? '' : '(OCR yapılamadı)'}</p>
                                        {k.tahmin_edilen_etiket && <p>Tahmin edilen tür: {k.tahmin_edilen_etiket} {k.tur_uyumlu === false ? '(seçilenle uyuşmuyor)' : ''}</p>}
                                        {k.belge_no && <p>Belge no: {k.belge_no}</p>}
                                        {k.tarihler?.length > 0 && <p>Tarihler: {k.tarihler.join(', ')}</p>}
                                        {k.ilana_ait_ipuclari?.map((i) => <p key={i} className="text-emerald-700">✓ {i}</p>)}
                                        {k.uyarilar?.map((u) => <p key={u} className="text-amber-700">⚠ {u}</p>)}
                                        {k.risk_uyarilari?.map((u) => <p key={u} className="font-semibold text-red-700">🚩 {u}</p>)}
                                    </div>
                                )}

                                {b.durum === 'reddedildi' && b.red_aciklamasi && <p className="mt-3 text-xs text-red-700">Ret nedeni: {b.red_aciklamasi}</p>}

                                {b.durum === 'beklemede' && (
                                    <div className="mt-4">
                                        {redId === b.id ? (
                                            <div>
                                                <textarea value={redNeden} onChange={(e) => setRedNeden(e.target.value)} rows={2} placeholder="Ret nedeni (zorunlu)"
                                                    className="w-full rounded-xl border border-slate-300 p-2 text-sm" />
                                                <div className="mt-2 flex gap-2">
                                                    <button onClick={() => karar(b.id, 'reddedildi', redNeden)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Reddet</button>
                                                    <button onClick={() => { setRedId(null); setRedNeden(''); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Vazgeç</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex gap-2">
                                                <button onClick={() => karar(b.id, 'onaylandi')} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">Onayla</button>
                                                <button onClick={() => setRedId(b.id)} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Reddet</button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </main>
        </div>
    );
}
