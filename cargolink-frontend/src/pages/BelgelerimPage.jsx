import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { profilBelgeListeAPI, profilBelgeYukleAPI } from '../api/tasiyiciBelgeler.api';
import { belgeAc, DURUM_ETIKET, dosyaOku, ocrOku } from '../utils/belgeYardimci';

const MAX_MB = 5;

export default function BelgelerimPage() {
    const [params] = useSearchParams();
    const ilkKayit = params.get('ilk') === '1';
    const [veri, setVeri] = useState(null);
    const [hata, setHata] = useState('');
    const [acik, setAcik] = useState(null);
    const [dosya, setDosya] = useState(null);
    const [gecerlilik, setGecerlilik] = useState('');
    const [mesgul, setMesgul] = useState('');
    const [sonOnKontrol, setSonOnKontrol] = useState(null);

    const yukle = useCallback(async () => {
        try {
            const res = await profilBelgeListeAPI();
            setVeri(res.data.veri);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Belgeler alınamadı.');
        }
    }, []);

    useEffect(() => { yukle(); }, [yukle]);

    const formAc = (anahtar) => {
        setAcik(acik === anahtar ? null : anahtar);
        setDosya(null); setGecerlilik(''); setSonOnKontrol(null); setHata('');
    };

    const gonder = async (k, aracId) => {
        if (!dosya) { setHata('Bir dosya seçin.'); return; }
        if (dosya.size > MAX_MB * 1024 * 1024) { setHata(`Dosya ${MAX_MB} MB'dan büyük olamaz.`); return; }
        if (k.gecerlilik_gerekli && !gecerlilik) { setHata('Son geçerlilik tarihini girin.'); return; }
        setHata('');
        try {
            let ocrMetin = null;
            if (dosya.type.startsWith('image/')) {
                setMesgul('Belge okunuyor (OCR)...');
                try { ocrMetin = await ocrOku(dosya); } catch { ocrMetin = null; }
            }
            setMesgul('Yükleniyor...');
            const icerik = await dosyaOku(dosya);
            const res = await profilBelgeYukleAPI({
                belge_turu: k.tur, dosya_adi: dosya.name, icerik_base64: icerik,
                gecerlilik_tarihi: gecerlilik || null, ocr_metin: ocrMetin,
                ...(aracId ? { arac_id: aracId } : {}),
            });
            setSonOnKontrol(res.data.veri.on_kontrol);
            setDosya(null); setGecerlilik('');
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || err.message || 'Yükleme başarısız.');
        } finally {
            setMesgul('');
        }
    };

    const satir = (k, i, dizi, aracId) => {
        const anahtar = `${aracId || ''}:${k.tur}`;
        const d = DURUM_ETIKET[k.durum];
                            const son = k.belgeler[0];
                            const baslik = k.kapsam === 'sirket' ? '🏭 Şirket belgeleri' : '👤 Sürücü belgeleri';
                            const ilkMi = !aracId && (i === 0 || dizi[i - 1].kapsam !== k.kapsam);
                            return (
                                <li key={anahtar} className="py-3">
                                    {ilkMi && veri.kurumsal && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{baslik}</p>}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-slate-900">
                                            {k.etiket} {k.zorunlu && <span className="text-red-500" title="Zorunlu">*</span>}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d.sinif}`}>{d.yazi}</span>
                                            {son && <button onClick={() => belgeAc(son.id, 'profil').catch(() => setHata('Dosya açılamadı.'))} className="text-xs font-medium text-slate-700 underline">Görüntüle</button>}
                                            <button onClick={() => formAc(anahtar)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50">
                                                {acik === anahtar ? 'Kapat' : son ? 'Yenile' : 'Yükle'}
                                            </button>
                                        </div>
                                    </div>

                                    {son?.durum === 'reddedildi' && son.red_aciklamasi && (
                                        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Ret nedeni: {son.red_aciklamasi}</p>
                                    )}
                                    {son?.gecerlilik_tarihi && (
                                        <p className={`mt-1 text-[11px] ${son.gecerlilik_durumu === 'dolmus' ? 'text-red-600' : son.gecerlilik_durumu === 'yaklasiyor' ? 'text-amber-700' : 'text-slate-400'}`}>
                                            Son geçerlilik: {new Date(son.gecerlilik_tarihi).toLocaleDateString('tr-TR')}
                                            {son.gecerlilik_durumu === 'yaklasiyor' && ' (süresi yaklaşıyor)'}
                                            {son.gecerlilik_durumu === 'dolmus' && ' (süresi dolmuş)'}
                                        </p>
                                    )}

                                    {acik === anahtar && (
                                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                                            <input type="file" accept="application/pdf,image/png,image/jpeg"
                                                onChange={(e) => setDosya(e.target.files?.[0] || null)} className="block w-full text-xs" />
                                            <p className="mt-1 text-[11px] text-slate-400">PDF, JPG veya PNG · en fazla {MAX_MB} MB · görsellerde otomatik OCR ön kontrolü yapılır</p>
                                            {k.gecerlilik_gerekli && (
                                                <label className="mt-2 block text-xs text-slate-700">Son geçerlilik tarihi
                                                    <input type="date" value={gecerlilik} onChange={(e) => setGecerlilik(e.target.value)}
                                                        className="mt-1 block rounded-lg border border-slate-300 px-2 py-1 text-sm" />
                                                </label>
                                            )}
                                            <button onClick={() => gonder(k, aracId)} disabled={!!mesgul}
                                                className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
                                                {mesgul || 'Belgeyi gönder'}
                                            </button>
                                            {sonOnKontrol && (
                                                <div className="mt-2 rounded-lg bg-white p-2 text-[11px] leading-relaxed text-slate-600">
                                                    <p className="font-semibold text-slate-700">🤖 Otomatik ön kontrol {sonOnKontrol.ocr_yapildi ? '' : '(OCR yapılamadı)'}</p>
                                                    {sonOnKontrol.ilana_ait_ipuclari?.map((i) => <p key={i} className="text-emerald-700">✓ {i}</p>)}
                                                    {sonOnKontrol.uyarilar?.map((u) => <p key={u} className="text-amber-700">⚠ {u}</p>)}
                                                    <p className="mt-1 italic text-slate-400">{sonOnKontrol.not}</p>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </li>
                            );
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                {ilkKayit && (
                    <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                        🎉 Kaydınız tamamlandı. Teklif verebilmek için aşağıdaki zorunlu belgeleri bir kez yükleyin. Yöneticimiz inceleyip onayladıktan sonra hesabınız
                        "Onaylı taşıyıcı" olur. Belgeleriniz saklanır, her işte yeniden yüklemeniz gerekmez.
                    </div>
                )}

                <div className="mb-2 flex items-center justify-between gap-3">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">Belgelerim</h1>
                    {veri && (veri.onayli
                        ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">✅ Hesabınız onaylı</span>
                        : <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">⏳ Onay bekliyor</span>)}
                </div>
                <p className="mb-5 text-sm text-slate-500">
                    Sürücü ve araç belgeleri bir kez yüklenir ve doğrulanır. Süresi dolan belgeler için bildirim alırsınız; süresi dolunca onayınız kalkar.
                    Hesabınızdaki ad-soyad ve plaka ({veri?.plaka || '...'}) belgelerle karşılaştırılır. <Link to="/profil" className="underline">Profilime dön</Link>
                </p>

                {veri && !veri.onayli && (
                    <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
                        Onay için eksik/onaysız zorunlu belgeler: <strong>{veri.eksikler.join(', ')}</strong>
                    </p>
                )}
                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <ul className="divide-y divide-slate-100">
                        {veri?.liste.map((k, i, dizi) => satir(k, i, dizi, null))}
                    </ul>
                </div>
                {veri?.araclar?.map((a) => (
                    <div key={a.arac_id} className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">🚛 Araç belgeleri · {a.plaka} ({a.arac_turu})</p>
                            {a.onaylandi
                                ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✅ Araç onaylı</span>
                                : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">⏳ Onay bekliyor</span>}
                        </div>
                        <ul className="divide-y divide-slate-100">
                            {a.liste.map((k, i, dizi) => satir(k, i, dizi, a.arac_id))}
                        </ul>
                    </div>
                ))}
                <p className="mt-3 text-[11px] text-slate-400">Belgeleriniz yalnızca size ve yönetici ekibine görünür.</p>
            </main>
        </div>
    );
}
