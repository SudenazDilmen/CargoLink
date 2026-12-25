import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { ilanDetayAPI, ilanTamamlaAPI } from '../api/ilanlar.api';
import {
    teklifVerAPI,
    teklifGuncelleAPI,
    ilanTeklifleriAPI,
    benimTekliflerimAPI,
    teklifKabulAPI,
    teklifRedAPI,
} from '../api/teklifler.api';
import {
    benimDegerlendirmemAPI,
    degerlendirmeOlusturAPI,
} from '../api/degerlendirmeler.api';
import Navbar from '../components/Navbar';
import OnerilenTasiyicilar from '../components/OnerilenTasiyicilar';
import IlanSohbeti from '../components/IlanSohbeti';
import OdemeKarti from '../components/OdemeKarti';
import IptalKarti from '../components/IptalKarti';
import CanliHarita from '../components/CanliHarita';
import TeklifBelgeYukle from '../components/TeklifBelgeYukle';
import TeklifBelgeleri from '../components/TeklifBelgeleri';
import AracAtaKarti from '../components/AracAtaKarti';
import { teklifVerebilir, aracYonetebilir, odemeGorebilir } from '../utils/yetki';
import { tasiyiciGosterim } from '../utils/isim';

const DURUM_STYLE = {
    aktif: 'bg-blue-50 text-slate-950',
    eslesme: 'bg-blue-100 text-blue-700',
    tamamlandi: 'bg-purple-100 text-purple-700',
    iptal: 'bg-red-100 text-red-700',
};

const DURUM_LABEL = {
    aktif: 'Aktif',
    eslesme: 'Eşleşti',
    tamamlandi: 'Tamamlandı',
    iptal: 'İptal',
};

const TEKLIF_DURUM = {
    beklemede: { label: 'Beklemede', style: 'bg-yellow-100 text-yellow-700' },
    kabul_edildi: { label: 'Kabul Edildi', style: 'bg-slate-100 text-slate-900' },
    reddedildi: { label: 'Reddedildi', style: 'bg-red-100 text-red-600' },
};

const BELGE_ETIKET = {
    cmr: 'CMR taşıma senedi',
    nakliyat_sigortasi: 'Nakliyat (yük) sigortası poliçesi',
    adr_belgesi: 'ADR (tehlikeli madde) belgesi',
    tasima_sozlesmesi: 'İmzalı taşıma sözleşmesi',
};

const hataMesaji = (err, varsayilan) => err?.response?.data?.mesaj || varsayilan;
const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;
const tarih = (t) => (t ? new Date(t).toLocaleDateString('tr-TR') : '—');

export default function IlanDetayPage() {
    const { id } = useParams();
    const { kullanici } = useAuth();
    const navigate = useNavigate();

    const [ilan, setIlan] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [teklifler, setTeklifler] = useState([]);
    const [benimTeklifim, setBenimTeklifim] = useState(null);
    const [benimDegerlendirmem, setBenimDegerlendirmem] = useState(null);
    const [teklifModal, setTeklifModal] = useState(false);
    const [degerModal, setDegerModal] = useState(false);
    const [puan, setPuan] = useState(0);
    const [gonderiliyor, setGonderiliyor] = useState(false);
    const [mesaj, setMesaj] = useState(null);
    const [belgelerTamam, setBelgelerTamam] = useState(true);   // işverenin istediği işe özel belgeler yüklendi mi

    const { register, handleSubmit, reset } = useForm();
    const { register: regDeger, handleSubmit: handleDeger, reset: resetDeger } = useForm();

    const bildir = (type, text) => {
        setMesaj({ type, text });
        setTimeout(() => setMesaj(null), 3500);
    };

    const yukle = useCallback(async () => {
        let veri;

        try {
            const res = await ilanDetayAPI(id);
            veri = res.data.veri;
            setIlan(veri);
        } catch (err) {
            console.error('İlan yüklenemedi:', err);
            setIlan(null);
            setYukleniyor(false);
            return;
        }

        const sahibi = kullanici?.id === veri.isveren_id;

        try {
            if (sahibi) {
                const r = await ilanTeklifleriAPI(id);
                setTeklifler(r.data.veri || []);
            } else {
                setTeklifler([]);
            }

            if (kullanici?.rol === 'tasiyici') {
                const r = await benimTekliflerimAPI();
                const buIlan = (r.data.veri || []).filter((t) => t.ilan_id === id);
                // Önce kendi teklifim; yoksa şirketimin kabul edilmiş teklifi (çalışanlar için)
                setBenimTeklifim(
                    buIlan.find((t) => t.tasiyici_id === kullanici.id)
                    || buIlan.find((t) => t.durum === 'kabul_edildi')
                    || null
                );
            } else {
                setBenimTeklifim(null);
            }

            if (kullanici && veri.durum === 'tamamlandi') {
                const r = await benimDegerlendirmemAPI(id);
                setBenimDegerlendirmem(r.data.veri || null);
            } else {
                setBenimDegerlendirmem(null);
            }
        } catch (err) {
            console.error('İlan ek bilgileri yüklenemedi:', err);
        } finally {
            setYukleniyor(false);
        }
    }, [id, kullanici]);

    useEffect(() => {
        yukle();
    }, [yukle]);

    const teklifModalAc = () => {
        setBelgelerTamam(!!benimTeklifim);
        reset({
            teklif_fiyat: benimTeklifim ? Number(benimTeklifim.teklif_fiyat) : '',
            tahmini_sure:
                benimTeklifim && benimTeklifim.tahmini_sure !== 'Belirtilmedi'
                    ? benimTeklifim.tahmini_sure
                    : '',
            mesaj: benimTeklifim?.mesaj || '',
        });

        setTeklifModal(true);
    };

    const handleTeklifGonder = async (data) => {
        setGonderiliyor(true);

        const govde = {
            teklif_fiyat: Number(data.teklif_fiyat),
            tahmini_sure: data.tahmini_sure,
            mesaj: data.mesaj,
        };

        try {
            if (benimTeklifim) {
                await teklifGuncelleAPI(benimTeklifim.id, govde);
                bildir('success', 'Teklifiniz güncellendi.');
            } else {
                await teklifVerAPI({ ilan_id: id, ...govde });
                bildir('success', 'Teklifiniz gönderildi!');
            }

            setTeklifModal(false);
            await yukle();
        } catch (err) {
            bildir('error', hataMesaji(err, 'Teklif gönderilemedi.'));
        } finally {
            setGonderiliyor(false);
        }
    };

    const handleKabul = async (teklifId) => {
        if (!window.confirm(
            'Bu teklifi kabul etmek istiyor musunuz? Diğer bekleyen teklifler otomatik reddedilecek.'
        )) return;

        try {
            await teklifKabulAPI(teklifId);
            bildir('success', 'Teklif kabul edildi!');
            await yukle();
        } catch (err) {
            bildir('error', hataMesaji(err, 'Teklif kabul edilemedi.'));
        }
    };

    const handleRed = async (teklifId) => {
        try {
            await teklifRedAPI(teklifId);
            bildir('success', 'Teklif reddedildi.');
            await yukle();
        } catch (err) {
            bildir('error', hataMesaji(err, 'Teklif reddedilemedi.'));
        }
    };

    const handleTamamla = async () => {
        if (!window.confirm('İşi tamamlandı olarak işaretlemek istiyor musunuz?')) return;

        try {
            await ilanTamamlaAPI(id);
            bildir('success', 'İş tamamlandı. Şimdi taşıyıcıyı değerlendirebilirsiniz.');
            await yukle();
        } catch (err) {
            bildir('error', hataMesaji(err, 'İş tamamlanamadı.'));
        }
    };

    const degerModalAc = () => {
        setPuan(0);
        resetDeger({ yorum: '' });
        setDegerModal(true);
    };

    const handleDegerGonder = async (data) => {
        if (puan < 1) {
            bildir('error', 'Lütfen 1-5 arasında bir puan seçin.');
            return;
        }

        setGonderiliyor(true);

        try {
            await degerlendirmeOlusturAPI({ ilan_id: id, puan, yorum: data.yorum });
            setDegerModal(false);
            bildir('success', 'Değerlendirmeniz kaydedildi.');
            await yukle();
        } catch (err) {
            bildir('error', hataMesaji(err, 'Değerlendirme kaydedilemedi.'));
        } finally {
            setGonderiliyor(false);
        }
    };

    if (yukleniyor) {
        return (
            <div className="min-h-screen bg-slate-50">
                <Navbar />
                <div className="flex items-center justify-center py-32">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-600 border-t-transparent" />
                </div>
            </div>
        );
    }

    if (!ilan) {
        return (
            <div className="min-h-screen bg-slate-50">
                <Navbar />
                <div className="py-20 text-center text-slate-600">İlan bulunamadı.</div>
            </div>
        );
    }

    const benimIlanim = kullanici?.id === ilan.isveren_id;
    const tasiyiciMi = kullanici?.rol === 'tasiyici';
    const kendiTeklifim = !!benimTeklifim && benimTeklifim.tasiyici_id === kullanici?.id;
    const durum = ilan.durum?.toLowerCase();
    const isverenAd = ilan.isveren ? `${ilan.isveren.ad} ${ilan.isveren.soyad}` : '—';
    const kabulEdilen = teklifler.find((t) => t.durum === 'kabul_edildi');

    // Taşıyıcı tarafında değerlendirmeyi şirket adına sahip/yönetici/operasyon yapar (sürücü ve belge sorumlusu yapamaz)
    const degerlendirebilir =
        durum === 'tamamlandi' &&
        (benimIlanim || (benimTeklifim?.durum === 'kabul_edildi' && teklifVerebilir(kullanici)));
    const karsiTaraf = benimIlanim ? 'Taşıyıcıyı' : 'İşvereni';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />

            {mesaj && (
                <div className={`fixed right-4 top-20 z-50 rounded-2xl px-5 py-3 text-sm font-medium text-white shadow-lg ${
                    mesaj.type === 'success' ? 'bg-slate-900' : 'bg-red-500'
                }`}>
                    {mesaj.text}
                </div>
            )}

            <div className="mx-auto max-w-6xl px-4 py-8">
                <Link
                    to="/ilanlar"
                    className="mb-5 inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-950 hover:underline"
                >
                    ← İlanlara Dön
                </Link>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="space-y-5 lg:col-span-2">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <div className="mb-5 flex items-start justify-between gap-3">
                                <h1 className="font-baloo text-xl font-bold text-gray-900">
                                    {ilan.baslik}
                                </h1>
                                <span className={`flex-shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                                    DURUM_STYLE[durum] || 'bg-gray-100 text-gray-600'
                                }`}>
                                    {DURUM_LABEL[durum] || ilan.durum}
                                </span>
                            </div>

                            <div className="mb-5 flex items-center gap-4 rounded-2xl bg-slate-50 p-5">
                                <div className="flex-1 text-center">
                                    <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950">
                                        <span className="text-xs text-white">📍</span>
                                    </div>
                                    <p className="mb-0.5 text-xs text-slate-600">Çıkış</p>
                                    <p className="font-baloo font-bold text-gray-800">{ilan.cikis_sehri}</p>
                                </div>

                                <div className="text-2xl font-bold text-slate-500">→</div>

                                <div className="flex-1 text-center">
                                    <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900">
                                        <span className="text-xs text-white">🏁</span>
                                    </div>
                                    <p className="mb-0.5 text-xs text-slate-600">Varış</p>
                                    <p className="font-baloo font-bold text-gray-800">{ilan.varis_sehri}</p>
                                </div>
                            </div>

                            {ilan.rota && ilan.rota.mesafe_km > 0 && (
                                <p className="-mt-2 mb-5 text-center text-xs text-slate-600">
                                    📏 Yaklaşık {ilan.rota.mesafe_km.toLocaleString('tr-TR')} km · ≈ {String(ilan.rota.sure_saat).replace('.', ',')} saat yolculuk
                                </p>
                            )}

                            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3">
                                {[
                                    { label: 'Yük Türü', value: ilan.yuk_turu, icon: '📦' },
                                    { label: 'Tonaj', value: `${ilan.tonaj} ton`, icon: '⚖️' },
                                    { label: 'Yükleme', value: tarih(ilan.yukleme_tarihi), icon: '📅' },
                                    { label: 'Teslim', value: tarih(ilan.teslim_tarihi), icon: '🎯' },
                                    { label: 'Bütçe', value: ilan.beklenen_fiyat ? tl(ilan.beklenen_fiyat) : 'Belirtilmemiş', icon: '💰' },
                                    { label: 'Acil', value: ilan.acil_mi ? '🚨 Evet' : 'Hayır', icon: '⚡' },
                                ].map(({ label, value, icon }) => (
                                    <div key={label} className="rounded-xl bg-slate-50 p-3">
                                        <p className="mb-1 text-xs text-slate-600">{icon} {label}</p>
                                        <p className="text-sm font-semibold text-gray-800">{value}</p>
                                    </div>
                                ))}
                            </div>

                            {ilan.aciklama && (
                                <div className="rounded-xl bg-gray-50 p-4">
                                    <p className="mb-1 text-xs font-medium text-slate-600">Açıklama</p>
                                    <p className="text-sm leading-relaxed text-gray-700">{ilan.aciklama}</p>
                                </div>
                            )}

                            {ilan.istenen_belgeler?.length > 0 && (
                                <div className="mt-3 rounded-xl bg-amber-50 p-4">
                                    <p className="mb-1 text-xs font-medium text-amber-900">📎 Taşıyıcıdan istenen belgeler</p>
                                    <p className="text-sm text-amber-950">{ilan.istenen_belgeler.map((t) => BELGE_ETIKET[t] || t).join(' · ')}</p>
                                    <p className="mt-1 text-[11px] text-amber-900">Teklif verirken bu belgeler yüklenir.</p>
                                </div>
                            )}

                            {ilan.esya_ozelligi && (
                                <div className="mt-3 rounded-xl bg-gray-50 p-4">
                                    <p className="mb-1 text-xs font-medium text-slate-600">Eşya Özelliği</p>
                                    <p className="text-sm text-gray-700">{ilan.esya_ozelligi}</p>
                                </div>
                            )}
                        </div>

                        {benimIlanim && (
                            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <h2 className="mb-4 font-baloo text-lg font-bold text-gray-800">
                                    Gelen Teklifler ({teklifler.length})
                                </h2>

                                {teklifler.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-slate-600">Henüz teklif gelmedi.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {teklifler.map((t) => {
                                            const profil = t.tasiyici?.tasiyici_profil;
                                            const puanDeger = profil ? Number(profil.ortalama_puan) : 0;
                                            const durumBilgi = TEKLIF_DURUM[t.durum];

                                            return (
                                                <div
                                                    key={t.id}
                                                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-gray-800">
                                                            {tasiyiciGosterim(t).ana}
                                                            {profil?.onaylandi && (
                                                                <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">✓ Onaylı taşıyıcı</span>
                                                            )}
                                                            {puanDeger > 0 && (
                                                                <span className="ml-2 text-xs font-medium text-yellow-600">
                                                                    ⭐ {puanDeger.toFixed(1)}
                                                                </span>
                                                            )}
                                                        </p>
                                                        {tasiyiciGosterim(t).yetkili && (
                                                            <p className="mt-0.5 text-xs text-slate-500">Yetkili: {tasiyiciGosterim(t).yetkili}</p>
                                                        )}

                                                        {profil && (
                                                            <p className="mt-0.5 text-xs text-slate-600">
                                                                🚛 {String(profil.arac_turu).replace('_', ' ')} · {Number(profil.kapasite_ton)} ton
                                                                {profil.deneyim_yili > 0 && ` · ${profil.deneyim_yili} yıl deneyim`}
                                                            </p>
                                                        )}

                                                        {t.tahmini_sure && t.tahmini_sure !== 'Belirtilmedi' && (
                                                            <p className="mt-0.5 text-xs text-slate-600">⏱️ {t.tahmini_sure}</p>
                                                        )}

                                                        {t.mesaj && (
                                                            <p className="mt-0.5 text-xs italic text-slate-600">"{t.mesaj}"</p>
                                                        )}

                                                        <TeklifBelgeleri belgeler={t.belgeler} />

                                                        {t.fiyat_loglari?.length > 0 && (
                                                            <p className="mt-0.5 text-[11px] text-slate-600">
                                                                Fiyat güncellendi (eski: {tl(t.fiyat_loglari[0].eski_fiyat)})
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-shrink-0 items-center gap-3">
                                                        <p className="font-baloo font-bold text-slate-950">
                                                            {tl(t.teklif_fiyat)}
                                                        </p>

                                                        {t.durum === 'beklemede' && durum === 'aktif' ? (
                                                            <div className="flex gap-2">
                                                                <button
                                                                    onClick={() => handleKabul(t.id)}
                                                                    className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-700 hover:shadow-md"
                                                                >
                                                                    Kabul
                                                                </button>
                                                                <button
                                                                    onClick={() => handleRed(t.id)}
                                                                    className="rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-200"
                                                                >
                                                                    Red
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                                                durumBilgi?.style || 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {durumBilgi?.label || t.durum}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {!benimIlanim && benimTeklifim?.durum === 'kabul_edildi' && durum === 'eslesme' && aracYonetebilir(kullanici) && kullanici?.hesap_turu === 'kurumsal_tasiyici' && (
                            <AracAtaKarti ilanId={id} />
                        )}

                        {(benimIlanim || benimTeklifim?.durum === 'kabul_edildi') &&
                            (durum === 'eslesme' || durum === 'tamamlandi') && (
                                <CanliHarita ilanId={id} rol={benimIlanim ? 'isveren' : 'tasiyici'} />
                            )}

                        {(benimIlanim || (benimTeklifim?.durum === 'kabul_edildi' && odemeGorebilir(kullanici))) &&
                            (durum === 'eslesme' || durum === 'tamamlandi' || durum === 'iptal') && (
                                <OdemeKarti ilanId={id} ilanDurum={durum} />
                            )}

                        {(benimIlanim || (benimTeklifim?.durum === 'kabul_edildi' && odemeGorebilir(kullanici))) &&
                            (durum === 'eslesme' || durum === 'iptal') && (
                                <IptalKarti ilanId={id} ilanDurum={durum} onDegisti={() => window.location.reload()} />
                            )}

                        {benimIlanim && teklifler.length > 0 && durum !== 'iptal' && (
                            <IlanSohbeti ilanId={id} isverenMi />
                        )}

                        {tasiyiciMi && kendiTeklifim && durum !== 'iptal' && (
                            <IlanSohbeti ilanId={id} karsiAd={isverenAd} />
                        )}

                        {benimIlanim && durum === 'aktif' && (
                            <OnerilenTasiyicilar ilanId={id} />
                        )}
                    </div>

                    <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-600">
                                İşveren
                            </p>
                            <div className="flex items-center gap-3">
                                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200">
                                    <span className="text-sm font-bold text-slate-900">
                                        {ilan.isveren?.ad?.[0]?.toUpperCase()}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-gray-800">{isverenAd}</p>
                                    {ilan.isveren?.telefon && <p className="text-xs text-slate-600">{ilan.isveren.telefon}</p>}
                                </div>
                            </div>

                            {!benimIlanim && (
                                <p className="mt-3 text-xs text-slate-600">{ilan.teklif_sayisi || 0} teklif verildi</p>
                            )}
                        </div>

                        {tasiyiciMi && kendiTeklifim && (
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <div className="mb-2 flex items-center justify-between">
                                    <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                                        Teklifiniz
                                    </p>
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                        TEKLIF_DURUM[benimTeklifim.durum]?.style || ''
                                    }`}>
                                        {TEKLIF_DURUM[benimTeklifim.durum]?.label || benimTeklifim.durum}
                                    </span>
                                </div>

                                <p className="font-baloo text-2xl font-bold text-slate-950">
                                    {tl(benimTeklifim.teklif_fiyat)}
                                </p>

                                {benimTeklifim.tahmini_sure !== 'Belirtilmedi' && (
                                    <p className="mt-1 text-xs text-slate-600">⏱️ {benimTeklifim.tahmini_sure}</p>
                                )}

                                {benimTeklifim.durum === 'beklemede' && durum === 'aktif' && (
                                    <button
                                        onClick={teklifModalAc}
                                        className="mt-3 w-full rounded-xl border-2 border-slate-300 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-slate-600 hover:bg-slate-100"
                                    >
                                        ✏️ Teklifi Güncelle
                                    </button>
                                )}

                                {benimTeklifim.durum === 'kabul_edildi' && (
                                    <p className="mt-3 text-xs font-medium text-slate-800">
                                        Tebrikler! İşveren teklifinizi kabul etti.
                                    </p>
                                )}
                            </div>
                        )}

                        {teklifVerebilir(kullanici) && !benimTeklifim && durum === 'aktif' && (
                            <button
                                onClick={teklifModalAc}
                                className="w-full rounded-xl bg-slate-950 py-3 font-baloo text-base font-bold text-white transition-colors hover:bg-slate-700 hover:shadow-md"
                            >
                                🚛 Teklif Ver
                            </button>
                        )}

                        {benimIlanim && durum === 'eslesme' && (
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-600">
                                    Eşleşen Taşıyıcı
                                </p>

                                {kabulEdilen && (
                                    <p className="mb-3 text-sm font-semibold text-gray-800">
                                        {tasiyiciGosterim(kabulEdilen).ana} · {tl(kabulEdilen.teklif_fiyat)}
                                    </p>
                                )}

                                <button
                                    onClick={handleTamamla}
                                    className="w-full rounded-xl bg-slate-900 py-2.5 font-baloo font-bold text-white transition-colors hover:bg-slate-700 hover:shadow-md"
                                >
                                    🏁 İşi Tamamla
                                </button>
                            </div>
                        )}

                        {durum === 'tamamlandi' &&
                            (benimIlanim || benimTeklifim?.durum === 'kabul_edildi') && (
                                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-600">
                                        Değerlendirme
                                    </p>

                                    {benimDegerlendirmem ? (
                                        <div>
                                            <p className="text-sm text-gray-700">
                                                {'⭐'.repeat(benimDegerlendirmem.puan)}
                                                <span className="text-slate-600"> ({benimDegerlendirmem.puan}/5)</span>
                                            </p>
                                            {benimDegerlendirmem.yorum && (
                                                <p className="mt-1 text-xs italic text-slate-600">
                                                    "{benimDegerlendirmem.yorum}"
                                                </p>
                                            )}
                                            <p className="mt-2 text-xs text-slate-600">Bu işi değerlendirdiniz.</p>
                                        </div>
                                    ) : degerlendirebilir && (
                                        <button
                                            onClick={degerModalAc}
                                            className="w-full rounded-xl bg-slate-950 py-2.5 font-baloo font-bold text-white transition-colors hover:bg-slate-700 hover:shadow-md"
                                        >
                                            ⭐ {karsiTaraf} Değerlendir
                                        </button>
                                    )}
                                </div>
                            )}

                        {benimIlanim && (
                            <button
                                onClick={() => navigate('/isveren')}
                                className="w-full rounded-xl border-2 border-gray-200 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:border-slate-700 hover:bg-slate-100"
                            >
                                ← Panelime Dön
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {teklifModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => setTeklifModal(false)}
                    />
                    <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h3 className="mb-4 font-baloo text-lg font-bold text-gray-800">
                            {benimTeklifim ? 'Teklifi Güncelle' : 'Teklif Ver'}
                        </h3>

                        <form onSubmit={handleSubmit(handleTeklifGonder)} className="space-y-4">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-600">
                                    Teklif Fiyatı (₺) *
                                </label>
                                <input
                                    type="number"
                                    placeholder="12000"
                                    step="0.01"
                                    min="1"
                                    className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-sm outline-none focus:border-slate-600"
                                    {...register('teklif_fiyat', { required: true, min: 1 })}
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-600">
                                    Tahmini Teslim Süresi
                                </label>
                                <input
                                    type="text"
                                    placeholder="Örn: 2 gün"
                                    className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-sm outline-none focus:border-slate-600"
                                    {...register('tahmini_sure')}
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-600">
                                    Mesaj (opsiyonel)
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="İşveren için notunuz..."
                                    className="w-full resize-none rounded-xl border-2 border-gray-200 px-4 py-3 text-sm outline-none focus:border-slate-600"
                                    {...register('mesaj')}
                                />
                            </div>

                            {ilan.istenen_belgeler?.length > 0 && (
                                <TeklifBelgeYukle ilanId={id} onDurum={setBelgelerTamam} />
                            )}

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setTeklifModal(false)}
                                    className="flex-1 rounded-xl border-2 border-gray-200 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:border-slate-600 hover:bg-slate-100"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={gonderiliyor || (!benimTeklifim && ilan.istenen_belgeler?.length > 0 && !belgelerTamam)}
                                    className="flex-1 rounded-xl bg-slate-950 py-2.5 font-baloo font-bold text-white transition-colors enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-60"
                                >
                                    {gonderiliyor ? 'Gönderiliyor...' : benimTeklifim ? 'Güncelle' : 'Gönder'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {degerModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => setDegerModal(false)}
                    />
                    <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h3 className="mb-1 font-baloo text-lg font-bold text-gray-800">
                            {karsiTaraf} Değerlendir
                        </h3>
                        <p className="mb-4 text-xs text-slate-600">
                            "{ilan.baslik}" işi için puanınızı seçin.
                        </p>

                        <form onSubmit={handleDeger(handleDegerGonder)} className="space-y-4">
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <button
                                        type="button"
                                        key={n}
                                        onClick={() => setPuan(n)}
                                        aria-label={`${n} puan`}
                                        className={`text-3xl transition-transform hover:scale-110 ${
                                            n <= puan ? '' : 'grayscale opacity-40'
                                        }`}
                                    >
                                        ⭐
                                    </button>
                                ))}
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-gray-600">
                                    Yorum (opsiyonel)
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Deneyiminizi paylaşın..."
                                    className="w-full resize-none rounded-xl border-2 border-gray-200 px-4 py-3 text-sm outline-none focus:border-slate-600"
                                    {...regDeger('yorum')}
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setDegerModal(false)}
                                    className="flex-1 rounded-xl border-2 border-gray-200 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:border-slate-600 hover:bg-slate-100"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={gonderiliyor}
                                    className="flex-1 rounded-xl bg-slate-950 py-2.5 font-baloo font-bold text-white transition-colors enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-60"
                                >
                                    {gonderiliyor ? 'Kaydediliyor...' : 'Kaydet'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}