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
    const [sekme, setSekme] = useState(null);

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

    // ---- Sekmeler ve ilerleme hesapları ----
    const sirketKalemleri = veri?.liste.filter((k) => k.kapsam === 'sirket') ?? [];
    const surucuKalemleri = veri?.liste.filter((k) => k.kapsam === 'profil') ?? [];
    const sayim = (kalemler) => {
        const z = kalemler.filter((k) => k.zorunlu);
        return { tamam: z.filter((k) => k.durum === 'onaylandi').length, toplam: z.length };
    };
    const aracSayim = (a) => sayim(a.liste);

    const sekmeler = veri ? [
        ...(veri.kurumsal ? [{ id: 'sirket', baslik: '🏭 Şirket', s: sayim(sirketKalemleri) }] : []),
        ...(veri.rol !== 'surucu' ? [{ id: 'araclar', baslik: '🚛 Araçlar', s: veri.araclar.reduce((t, a) => { const x = aracSayim(a); return { tamam: t.tamam + x.tamam, toplam: t.toplam + x.toplam }; }, { tamam: 0, toplam: 0 }) }] : []),
        ...(surucuKalemleri.length > 0 ? [{ id: 'surucu', baslik: veri.rol === 'surucu' ? '👤 Belgelerim' : '👤 Sürücü belgelerim', s: sayim(surucuKalemleri) }] : []),
        ...(veri.suruculer?.length > 0 ? [{ id: 'ekip', baslik: '👥 Sürücü ekibi', s: { tamam: veri.suruculer.filter((x) => x.onayli).length, toplam: veri.suruculer.length } }] : []),
    ] : [];
    const aktifSekme = sekme && sekmeler.some((x) => x.id === sekme)
        ? sekme
        : (sekmeler.find((x) => x.s.tamam < x.s.toplam) || sekmeler[0])?.id;

    const satir = (k, aracId) => {
        const anahtar = `${aracId || ''}:${k.tur}`;
        const d = DURUM_ETIKET[k.durum];
        const son = k.belgeler[0];
        return (
            <li key={anahtar} className="py-3">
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

    const kutu = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                {ilkKayit && (
                    <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                        🎉 Kaydınız tamamlandı. {veri?.rol === 'surucu'
                            ? 'Size iş atanabilmesi için ehliyet ve SRC belgenizi bir kez yükleyin. Yöneticimiz onayladıktan sonra işlere atanabilirsiniz.'
                            : 'Teklif verebilmek için aşağıdaki zorunlu belgeleri bir kez yükleyin. Yöneticimiz inceleyip onayladıktan sonra hesabınız "Onaylı taşıyıcı" olur.'}
                        {' '}Belgeleriniz saklanır, her işte yeniden yüklemeniz gerekmez.
                    </div>
                )}

                <h1 className="font-baloo text-2xl font-bold text-slate-950">Belge Merkezi</h1>
                <p className="mb-5 text-sm text-slate-500">
                    {veri?.sirket_unvan ? <><strong>{veri.sirket_unvan}</strong> · </> : null}
                    Kalıcı belgeleriniz burada bir kez yüklenir ve doğrulanır. Süresi yaklaşan belgeler için bildirim alırsınız.
                    Bir işe özel evraklar (irsaliye, fatura, CMR…) ise ilgili işin sayfasındadır.
                </p>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {!veri && !hata && <p className="text-sm text-slate-500">Yükleniyor…</p>}

                {veri && (
                    <>
                        {/* Onay durumu özeti */}
                        <div className={`mb-5 rounded-2xl border p-5 ${veri.onayli ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-baloo text-lg font-bold text-slate-950">
                                    {veri.rol === 'surucu'
                                        ? (veri.onayli ? '✅ Belgeleriniz onaylı · işlere atanabilirsiniz' : '⏳ Belgeleriniz onay bekliyor')
                                        : (veri.onayli ? '✅ Hesabınız onaylı' : '⏳ Onay bekleniyor')}
                                </p>
                                {!veri.onayli && <span className="text-xs text-amber-900">{veri.rol === 'surucu' ? 'Zorunlu (*) belgeleriniz onaylanmadan size iş atanamaz' : 'Tüm zorunlu (*) belgeler onaylanınca teklif verebilirsiniz'}</span>}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {sekmeler.map((x) => (
                                    <button key={x.id} onClick={() => setSekme(x.id)}
                                        className="rounded-xl bg-white/80 px-3 py-2 text-left text-xs shadow-sm hover:bg-white">
                                        <span className="block font-semibold text-slate-900">{x.baslik}</span>
                                        <span className={x.s.tamam === x.s.toplam && x.s.toplam > 0 ? 'text-emerald-700' : 'text-amber-800'}>
                                            {x.s.toplam === 0 ? 'Zorunlu belge yok' : `${x.s.tamam}/${x.s.toplam} zorunlu belge onaylı`}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            {!veri.onayli && veri.eksikler.length > 0 && (
                                <p className="mt-3 text-xs text-amber-900">Eksik / onaysız: <strong>{veri.eksikler.join(', ')}</strong></p>
                            )}
                        </div>

                        {/* Sekmeler */}
                        <div className="mb-3 flex gap-1 border-b border-slate-200">
                            {sekmeler.map((x) => (
                                <button key={x.id} onClick={() => setSekme(x.id)}
                                    className={`-mb-px rounded-t-lg border-b-2 px-4 py-2 text-sm font-medium ${aktifSekme === x.id ? 'border-slate-900 text-slate-950' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                                    {x.baslik}
                                </button>
                            ))}
                        </div>

                        {aktifSekme === 'sirket' && (
                            <div className={kutu}>
                                <p className="mb-2 text-xs text-slate-500">Şirketin ticari varlığını doğrulayan belgeler (vergi levhası, ticaret sicil, imza sirküleri).</p>
                                <ul className="divide-y divide-slate-100">{sirketKalemleri.map((k) => satir(k, null))}</ul>
                            </div>
                        )}

                        {aktifSekme === 'araclar' && (
                            veri.araclar.length === 0 ? (
                                <div className={kutu}>
                                    <p className="text-sm text-slate-600">Aktif araç yok. <Link to="/araclar" className="underline">Araçlarım</Link> sayfasından araç ekleyin.</p>
                                </div>
                            ) : veri.araclar.map((a) => (
                                <div key={a.arac_id} className={`${kutu} mb-4`}>
                                    <div className="mb-1 flex items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-slate-900">{a.plaka} <span className="font-normal text-slate-500">· {String(a.arac_turu).replace('_', ' ')}</span></p>
                                        {a.onaylandi
                                            ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✅ Araç onaylı</span>
                                            : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">⏳ {aracSayim(a).tamam}/{aracSayim(a).toplam} belge onaylı</span>}
                                    </div>
                                    <ul className="divide-y divide-slate-100">{a.liste.map((k) => satir(k, a.arac_id))}</ul>
                                </div>
                            ))
                        )}

                        {aktifSekme === 'ekip' && (
                            <div className="space-y-4">
                                <p className="text-xs text-slate-500">Her sürücü kendi belgelerini kendi hesabından yükler. Burada yalnızca durumlarını izler ve belgeleri görüntülersiniz. Onaysız sürücüye iş atanamaz.</p>
                                {veri.suruculer.map((sc) => (
                                    <div key={sc.kullanici_id} className={kutu}>
                                        <div className="mb-1 flex items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-slate-900">{sc.ad}</p>
                                            {sc.onayli
                                                ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✅ İşe atanabilir</span>
                                                : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">⏳ Eksik: {sc.eksikler.join(', ')}</span>}
                                        </div>
                                        <ul className="divide-y divide-slate-100">
                                            {sc.liste.map((k) => {
                                                const d = DURUM_ETIKET[k.durum]; const son = k.belgeler[0];
                                                return (
                                                    <li key={k.tur} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                                                        <span className="text-slate-900">{k.etiket} {k.zorunlu && <span className="text-red-500">*</span>}</span>
                                                        <span className="flex items-center gap-2">
                                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d.sinif}`}>{d.yazi}</span>
                                                            {son && <button onClick={() => belgeAc(son.id, 'profil').catch(() => setHata('Dosya açılamadı.'))} className="text-xs font-medium text-slate-700 underline">Görüntüle</button>}
                                                        </span>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}

                        {aktifSekme === 'surucu' && (
                            <div className={kutu}>
                                <p className="mb-2 text-xs text-slate-500">Kişisel belgeleriniz (ehliyet, SRC, psikoteknik…). Hesaptaki ad-soyada göre karşılaştırılır; yalnızca siz yüklersiniz.</p>
                                <ul className="divide-y divide-slate-100">{surucuKalemleri.map((k) => satir(k, null))}</ul>
                            </div>
                        )}

                        <p className="mt-3 text-[11px] text-slate-400">Belgeleriniz yalnızca şirketinizin yetkili kişilerine ve yönetici ekibine görünür.</p>
                    </>
                )}
            </main>
        </div>
    );
}
