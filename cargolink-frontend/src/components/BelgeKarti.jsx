import { useState, useEffect, useCallback } from 'react';
import { belgeListeAPI, belgeYukleAPI, tasimaTuruAPI } from '../api/belgeler.api';
import { belgeAc, DURUM_ETIKET, dosyaOku, ocrOku } from '../utils/belgeYardimci';

const MAX_MB = 5;

function OnKontrolKutusu({ k }) {
    if (!k) return null;
    return (
        <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-700">🤖 Otomatik ön kontrol {k.ocr_yapildi ? '' : '(OCR yapılamadı)'}</p>
            {k.tahmin_edilen_etiket && <p>Tahmin edilen tür: {k.tahmin_edilen_etiket}</p>}
            {k.belge_no && <p>Belge no: {k.belge_no}</p>}
            {k.tarihler?.length > 0 && <p>Bulunan tarihler: {k.tarihler.join(', ')}</p>}
            {k.ilana_ait_ipuclari?.map((i) => <p key={i} className="text-emerald-700">✓ {i}</p>)}
            {k.uyarilar?.map((u) => <p key={u} className="text-amber-700">⚠ {u}</p>)}
            <p className="mt-1 italic text-slate-400">{k.not}</p>
        </div>
    );
}

export default function BelgeKarti({ ilanId }) {
    const [veri, setVeri] = useState(null);
    const [hata, setHata] = useState('');
    const [acik, setAcik] = useState(null);       // yükleme formu açık olan tür
    const [dosya, setDosya] = useState(null);
    const [gecerlilik, setGecerlilik] = useState('');
    const [mesgul, setMesgul] = useState('');
    const [sonOnKontrol, setSonOnKontrol] = useState(null);

    const yukle = useCallback(async () => {
        try {
            const res = await belgeListeAPI(ilanId);
            setVeri(res.data.veri);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Belgeler alınamadı.');
        }
    }, [ilanId]);

    useEffect(() => { yukle(); }, [yukle]);

    const formAc = (tur) => {
        setAcik(acik === tur ? null : tur);
        setDosya(null);
        setGecerlilik('');
        setSonOnKontrol(null);
        setHata('');
    };

    const gonder = async (kalem) => {
        if (!dosya) { setHata('Bir dosya seçin.'); return; }
        if (dosya.size > MAX_MB * 1024 * 1024) { setHata(`Dosya ${MAX_MB} MB'dan büyük olamaz.`); return; }
        if (kalem.gecerlilik_gerekli && !gecerlilik) { setHata('Son geçerlilik tarihini girin.'); return; }
        setHata('');
        try {
            let ocrMetin = null;
            if (dosya.type.startsWith('image/')) {
                setMesgul('Belge okunuyor (OCR)...');
                try { ocrMetin = await ocrOku(dosya); } catch { ocrMetin = null; }
            }
            setMesgul('Yükleniyor...');
            const icerik = await dosyaOku(dosya);
            const res = await belgeYukleAPI(ilanId, {
                belge_turu: kalem.tur, dosya_adi: dosya.name, icerik_base64: icerik,
                gecerlilik_tarihi: gecerlilik || null, ocr_metin: ocrMetin,
            });
            setSonOnKontrol(res.data.veri.on_kontrol);
            setDosya(null);
            setGecerlilik('');
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || err.message || 'Yükleme başarısız.');
        } finally {
            setMesgul('');
        }
    };

    const turDegistir = async (deger) => {
        try { await tasimaTuruAPI(ilanId, deger); await yukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Güncellenemedi.'); }
    };

    if (!veri) return hata ? <p className="text-sm text-red-600">{hata}</p> : null;

    const { liste, ozet, ilan, rol } = veri;

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="font-baloo text-lg font-bold text-slate-950">📄 Bu işe özel evraklar</h2>
                {ozet.eksik > 0
                    ? <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-800">{ozet.eksik} eksik</span>
                    : <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">Eksik belge yok</span>}
            </div>
            <p className="mb-3 text-xs text-slate-500">
                Yalnızca bu taşımaya ait evraklar (irsaliye, fatura, CMR, teslim tutanağı…). Gerekli olanlar taşıma türüne ve aşamaya göre belirlenir.
                Yüklenen belgeleri yönetici inceler; otomatik ön kontrol hukuki onay değildir.
                {rol === 'tasiyici' && <> Ehliyet, ruhsat, sigorta gibi kalıcı belgeleriniz <a href="/belgelerim" className="underline">Belge Merkezi</a>'ndedir.</>}
            </p>

            {rol === 'isveren' && (
                <div className="mb-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                    <span className="text-slate-600">Taşıma türü:</span>
                    <button onClick={() => turDegistir(false)} className={`rounded-lg px-3 py-1 text-xs font-medium ${!ilan.uluslararasi ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>Yurt içi</button>
                    <button onClick={() => turDegistir(true)} className={`rounded-lg px-3 py-1 text-xs font-medium ${ilan.uluslararasi ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>Uluslararası</button>
                </div>
            )}
            {rol !== 'isveren' && ilan.uluslararasi && <p className="mb-3 text-xs font-medium text-slate-700">🌍 Uluslararası taşıma</p>}

            {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}

            <ul className="divide-y divide-slate-100">
                {liste.map((k) => {
                    const d = DURUM_ETIKET[k.durum];
                    const son = k.belgeler[0];
                    return (
                        <li key={k.tur} className="py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-sm font-medium text-slate-900">
                                        {k.etiket} {k.zorunlu && <span className="text-red-500" title="Zorunlu">*</span>}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                        Yükleyen: {k.yukleyen === 'isveren' ? 'İşveren' : 'Taşıyıcı'}{k.sadece_uluslararasi ? ' · Uluslararası' : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d.sinif}`}>{d.yazi}</span>
                                    {son && <button onClick={() => belgeAc(son.id).catch(() => setHata('Dosya açılamadı.'))} className="text-xs font-medium text-slate-700 underline">Görüntüle</button>}
                                    {k.yukleyebilir && (
                                        <button onClick={() => formAc(k.tur)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50">
                                            {acik === k.tur ? 'Kapat' : son ? 'Yeniden yükle' : 'Yükle'}
                                        </button>
                                    )}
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

                            {acik === k.tur && (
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
                                    <button onClick={() => gonder(k)} disabled={!!mesgul}
                                        className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
                                        {mesgul || 'Belgeyi gönder'}
                                    </button>
                                    <OnKontrolKutusu k={sonOnKontrol} />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
