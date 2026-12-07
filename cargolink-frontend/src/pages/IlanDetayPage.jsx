import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { ilanDetayAPI, ilanTamamlaAPI } from '../api/ilanlar.api';
import {
    teklifVerAPI, teklifGuncelleAPI, ilanTeklifleriAPI,
    benimTekliflerimAPI, teklifKabulAPI, teklifRedAPI,
} from '../api/teklifler.api';
import { benimDegerlendirmemAPI, degerlendirmeOlusturAPI } from '../api/degerlendirmeler.api';
import Navbar from '../components/Navbar';
import OnerilenTasiyicilar from '../components/OnerilenTasiyicilar';
import IlanSohbeti from '../components/IlanSohbeti';
import OdemeKarti from '../components/OdemeKarti';

const DURUM_STYLE = {
    aktif: 'bg-cargo-100 text-cargo-700',
    eslesme: 'bg-blue-100 text-blue-700',
    tamamlandi: 'bg-purple-100 text-purple-700',
    iptal: 'bg-red-100 text-red-700',
};

const DURUM_LABEL = {
    aktif: 'Aktif', eslesme: 'Eşleşti', tamamlandi: 'Tamamlandı', iptal: 'İptal',
};

const TEKLIF_DURUM = {
    beklemede: { label: 'Beklemede', style: 'bg-yellow-100 text-yellow-700' },
    kabul_edildi: { label: 'Kabul Edildi', style: 'bg-cargo-100 text-cargo-700' },
    reddedildi: { label: 'Reddedildi', style: 'bg-red-100 text-red-600' },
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
    const [teklifler, setTeklifler] = useState([]);              // ilan sahibi için
    const [benimTeklifim, setBenimTeklifim] = useState(null);    // taşıyıcı için
    const [benimDegerlendirmem, setBenimDegerlendirmem] = useState(null);
    const [teklifModal, setTeklifModal] = useState(false);
    const [degerModal, setDegerModal] = useState(false);
    const [puan, setPuan] = useState(0);
    const [gonderiliyor, setGonderiliyor] = useState(false);
    const [mesaj, setMesaj] = useState(null);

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

        // İlana bağlı ikincil veriler: biri başarısız olsa bile sayfa açık kalsın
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
                setBenimTeklifim((r.data.veri || []).find((t) => t.ilan_id === id) || null);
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

    useEffect(() => { yukle(); }, [yukle]);

    // ---- Taşıyıcı: teklif ver / güncelle ----
    const teklifModalAc = () => {
        reset({
            teklif_fiyat: benimTeklifim ? Number(benimTeklifim.teklif_fiyat) : '',
            tahmini_sure: benimTeklifim && benimTeklifim.tahmini_sure !== 'Belirtilmedi' ? benimTeklifim.tahmini_sure : '',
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

    // ---- İşveren: kabul / red / tamamla ----
    const handleKabul = async (teklifId) => {
        if (!window.confirm('Bu teklifi kabul etmek istiyor musunuz? Diğer bekleyen teklifler otomatik reddedilecek.')) return;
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

    // ---- Değerlendirme ----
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
            <div className="min-h-screen bg-cargo-50">
                <Navbar />
                <div className="flex justify-center items-center py-32">
                    <div className="w-10 h-10 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        );
    }

    if (!ilan) {
        return (
            <div className="min-h-screen bg-cargo-50">
                <Navbar />
                <div className="text-center py-20 text-gray-500">İlan bulunamadı.</div>
            </div>
        );
    }

    const benimIlanim = kullanici?.id === ilan.isveren_id;
    const tasiyiciMi = kullanici?.rol === 'tasiyici';
    const durum = ilan.durum?.toLowerCase();
    const isverenAd = ilan.isveren ? `${ilan.isveren.ad} ${ilan.isveren.soyad}` : '—';
    const kabulEdilen = teklifler.find((t) => t.durum === 'kabul_edildi');

    // Değerlendirme yapabilecek taraf: ilan sahibi veya kabul edilen taşıyıcı
    const degerlendirebilir =
        durum === 'tamamlandi' &&
        (benimIlanim || benimTeklifim?.durum === 'kabul_edildi');
    const karsiTaraf = benimIlanim ? 'Taşıyıcıyı' : 'İşvereni';

    return (
        <div className="min-h-screen bg-cargo-50">
            <Navbar />

            {mesaj && (
                <div className={`fixed top-20 right-4 z-50 px-5 py-3 rounded-2xl shadow-lg text-sm font-medium
          ${mesaj.type === 'success' ? 'bg-cargo-400 text-white' : 'bg-red-500 text-white'}`}>
                    {mesaj.text}
                </div>
            )}

            <div className="max-w-6xl mx-auto px-4 py-8">
                <Link to="/ilanlar"
                    className="inline-flex items-center gap-1 text-sm text-cargo-500 hover:text-cargo-600 mb-5 font-medium">
                    ← İlanlara Dön
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* Sol */}
                    <div className="lg:col-span-2 space-y-5">
                        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                            <div className="flex items-start justify-between gap-3 mb-5">
                                <h1 className="font-baloo font-bold text-xl text-gray-900">{ilan.baslik}</h1>
                                <span className={`text-xs font-medium px-3 py-1.5 rounded-full flex-shrink-0 ${DURUM_STYLE[durum] || 'bg-gray-100 text-gray-600'}`}>
                                    {DURUM_LABEL[durum] || ilan.durum}
                                </span>
                            </div>

                            {/* Güzergah */}
                            <div className="flex items-center gap-4 bg-cargo-50 rounded-2xl p-5 mb-5">
                                <div className="flex-1 text-center">
                                    <div className="w-8 h-8 bg-cargo-300 rounded-full flex items-center justify-center mx-auto mb-2">
                                        <span className="text-white text-xs">📍</span>
                                    </div>
                                    <p className="text-xs text-cargo-400 mb-0.5">Çıkış</p>
                                    <p className="font-baloo font-bold text-gray-800">{ilan.cikis_sehri}</p>
                                </div>
                                <div className="text-cargo-300 text-2xl font-bold">→</div>
                                <div className="flex-1 text-center">
                                    <div className="w-8 h-8 bg-cargo-400 rounded-full flex items-center justify-center mx-auto mb-2">
                                        <span className="text-white text-xs">🏁</span>
                                    </div>
                                    <p className="text-xs text-cargo-400 mb-0.5">Varış</p>
                                    <p className="font-baloo font-bold text-gray-800">{ilan.varis_sehri}</p>
                                </div>
                            </div>

                            {ilan.rota && ilan.rota.mesafe_km > 0 && (
                                <p className="text-xs text-gray-500 text-center -mt-2 mb-5">
                                    📏 Yaklaşık {ilan.rota.mesafe_km.toLocaleString('tr-TR')} km · ≈ {String(ilan.rota.sure_saat).replace('.', ',')} saat yolculuk
                                </p>
                            )}

                            {/* Bilgiler */}
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5">
                                {[
                                    { label: 'Yük Türü', value: ilan.yuk_turu, icon: '📦' },
                                    { label: 'Tonaj', value: `${ilan.tonaj} ton`, icon: '⚖️' },
                                    { label: 'Yükleme', value: tarih(ilan.yukleme_tarihi), icon: '📅' },
                                    { label: 'Teslim', value: tarih(ilan.teslim_tarihi), icon: '🎯' },
                                    { label: 'Bütçe', value: ilan.beklenen_fiyat ? tl(ilan.beklenen_fiyat) : 'Belirtilmemiş', icon: '💰' },
                                    { label: 'Acil', value: ilan.acil_mi ? '🚨 Evet' : 'Hayır', icon: '⚡' },
                                ].map(({ label, value, icon }) => (
                                    <div key={label} className="bg-cargo-50 rounded-xl p-3">
                                        <p className="text-xs text-gray-400 mb-1">{icon} {label}</p>
                                        <p className="text-sm font-semibold text-gray-800">{value}</p>
                                    </div>
                                ))}
                            </div>

                            {ilan.aciklama && (
                                <div className="bg-gray-50 rounded-xl p-4">
                                    <p className="text-xs text-gray-400 mb-1 font-medium">Açıklama</p>
                                    <p className="text-sm text-gray-700 leading-relaxed">{ilan.aciklama}</p>
                                </div>
                            )}

                            {ilan.esya_ozelligi && (
                                <div className="bg-gray-50 rounded-xl p-4 mt-3">
                                    <p className="text-xs text-gray-400 mb-1 font-medium">Eşya Özelliği</p>
                                    <p className="text-sm text-gray-700">{ilan.esya_ozelligi}</p>
                                </div>
                            )}
                        </div>

                        {/* Teklifler — sadece ilan sahibi görür */}
                        {benimIlanim && (
                            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                                <h2 className="font-baloo font-bold text-lg text-gray-800 mb-4">
                                    Gelen Teklifler ({teklifler.length})
                                </h2>
                                {teklifler.length === 0 ? (
                                    <p className="text-sm text-gray-400 text-center py-6">Henüz teklif gelmedi.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {teklifler.map((t) => {
                                            const profil = t.tasiyici?.tasiyici_profil;
                                            const puanDeger = profil ? Number(profil.ortalama_puan) : 0;
                                            const durumBilgi = TEKLIF_DURUM[t.durum];
                                            return (
                                                <div key={t.id}
                                                    className="flex items-center justify-between gap-3 p-4 bg-cargo-50 border border-cargo-100 rounded-xl">
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-gray-800">
                                                            {t.tasiyici ? `${t.tasiyici.ad} ${t.tasiyici.soyad}` : 'Taşıyıcı'}
                                                            {puanDeger > 0 && (
                                                                <span className="ml-2 text-xs font-medium text-yellow-600">⭐ {puanDeger.toFixed(1)}</span>
                                                            )}
                                                        </p>
                                                        {profil && (
                                                            <p className="text-xs text-gray-500 mt-0.5">
                                                                🚛 {String(profil.arac_turu).replace('_', ' ')} · {Number(profil.kapasite_ton)} ton
                                                                {profil.deneyim_yili > 0 && ` · ${profil.deneyim_yili} yıl deneyim`}
                                                            </p>
                                                        )}
                                                        {t.tahmini_sure && t.tahmini_sure !== 'Belirtilmedi' && (
                                                            <p className="text-xs text-gray-500 mt-0.5">⏱️ {t.tahmini_sure}</p>
                                                        )}
                                                        {t.mesaj && <p className="text-xs text-gray-500 mt-0.5 italic">"{t.mesaj}"</p>}
                                                        {t.fiyat_loglari?.length > 0 && (
                                                            <p className="text-[11px] text-gray-400 mt-0.5">Fiyat güncellendi (eski: {tl(t.fiyat_loglari[0].eski_fiyat)})</p>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-3 flex-shrink-0">
                                                        <p className="font-baloo font-bold text-cargo-500">{tl(t.teklif_fiyat)}</p>
                                                        {t.durum === 'beklemede' && durum === 'aktif' ? (
                                                            <div className="flex gap-2">
                                                                <button onClick={() => handleKabul(t.id)}
                                                                    className="bg-cargo-300 hover:bg-cargo-400 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition-colors">
                                                                    Kabul
                                                                </button>
                                                                <button onClick={() => handleRed(t.id)}
                                                                    className="bg-red-100 hover:bg-red-200 text-red-600 text-xs px-3 py-1.5 rounded-lg font-medium transition-colors">
                                                                    Red
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${durumBilgi?.style || 'bg-gray-100 text-gray-600'}`}>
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
                    {(benimIlanim || benimTeklifim?.durum === 'kabul_edildi') && (durum === 'eslesme' || durum === 'tamamlandi') && (
                        <OdemeKarti ilanId={id} ilanDurum={durum} />
                    )}
                    {benimIlanim && teklifler.length > 0 && durum !== 'iptal' && <IlanSohbeti ilanId={id} isverenMi />}
                    {tasiyiciMi && benimTeklifim && durum !== 'iptal' && <IlanSohbeti ilanId={id} karsiAd={isverenAd} />}
                    {benimIlanim && durum === 'aktif' && <OnerilenTasiyicilar ilanId={id} />}
                    </div>

                    {/* Sağ */}
                    <div className="space-y-4">
                        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                            <p className="text-xs text-gray-400 mb-3 font-medium uppercase tracking-wide">İşveren</p>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-cargo-200 rounded-full flex items-center justify-center">
                                    <span className="text-cargo-700 font-bold text-sm">
                                        {ilan.isveren?.ad?.[0]?.toUpperCase()}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-gray-800">{isverenAd}</p>
                                    <p className="text-xs text-gray-400">{ilan.isveren?.telefon}</p>
                                </div>
                            </div>
                            {!benimIlanim && (
                                <p className="text-xs text-gray-400 mt-3">{ilan.teklif_sayisi || 0} teklif verildi</p>
                            )}
                        </div>

                        {/* Taşıyıcı: teklif durumu / teklif ver */}
                        {tasiyiciMi && benimTeklifim && (
                            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Teklifiniz</p>
                                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${TEKLIF_DURUM[benimTeklifim.durum]?.style || ''}`}>
                                        {TEKLIF_DURUM[benimTeklifim.durum]?.label || benimTeklifim.durum}
                                    </span>
                                </div>
                                <p className="font-baloo font-bold text-2xl text-cargo-500">{tl(benimTeklifim.teklif_fiyat)}</p>
                                {benimTeklifim.tahmini_sure !== 'Belirtilmedi' && (
                                    <p className="text-xs text-gray-500 mt-1">⏱️ {benimTeklifim.tahmini_sure}</p>
                                )}
                                {benimTeklifim.durum === 'beklemede' && durum === 'aktif' && (
                                    <button onClick={teklifModalAc}
                                        className="w-full mt-3 border-2 border-cargo-200 hover:border-cargo-300 text-cargo-600
                      py-2 rounded-xl text-sm font-medium transition-colors">
                                        ✏️ Teklifi Güncelle
                                    </button>
                                )}
                                {benimTeklifim.durum === 'kabul_edildi' && (
                                    <p className="text-xs text-cargo-600 mt-3 font-medium">
                                        🎉 Tebrikler! İşveren teklifinizi kabul etti.
                                    </p>
                                )}
                            </div>
                        )}

                        {tasiyiciMi && !benimTeklifim && durum === 'aktif' && (
                            <button onClick={teklifModalAc}
                                className="w-full bg-cargo-300 hover:bg-cargo-400 text-white font-baloo font-bold
                  py-3 rounded-xl transition-colors text-base">
                                🚛 Teklif Ver
                            </button>
                        )}

                        {/* İşveren: eşleşmiş iş → tamamla */}
                        {benimIlanim && durum === 'eslesme' && (
                            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                                <p className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Eşleşen Taşıyıcı</p>
                                {kabulEdilen && (
                                    <p className="text-sm font-semibold text-gray-800 mb-3">
                                        {kabulEdilen.tasiyici?.ad} {kabulEdilen.tasiyici?.soyad} · {tl(kabulEdilen.teklif_fiyat)}
                                    </p>
                                )}
                                <button onClick={handleTamamla}
                                    className="w-full bg-cargo-400 hover:bg-cargo-500 text-white font-baloo font-bold py-2.5 rounded-xl transition-colors">
                                    🏁 İşi Tamamla
                                </button>
                            </div>
                        )}

                        {/* Değerlendirme */}
                        {durum === 'tamamlandi' && (benimIlanim || benimTeklifim?.durum === 'kabul_edildi') && (
                            <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                                <p className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Değerlendirme</p>
                                {benimDegerlendirmem ? (
                                    <div>
                                        <p className="text-sm text-gray-700">
                                            {'⭐'.repeat(benimDegerlendirmem.puan)}
                                            <span className="text-gray-400"> ({benimDegerlendirmem.puan}/5)</span>
                                        </p>
                                        {benimDegerlendirmem.yorum && (
                                            <p className="text-xs text-gray-500 mt-1 italic">"{benimDegerlendirmem.yorum}"</p>
                                        )}
                                        <p className="text-xs text-gray-400 mt-2">Bu işi değerlendirdiniz.</p>
                                    </div>
                                ) : degerlendirebilir && (
                                    <button onClick={degerModalAc}
                                        className="w-full bg-yellow-400 hover:bg-yellow-500 text-white font-baloo font-bold py-2.5 rounded-xl transition-colors">
                                        ⭐ {karsiTaraf} Değerlendir
                                    </button>
                                )}
                            </div>
                        )}

                        {benimIlanim && (
                            <button onClick={() => navigate('/isveren')}
                                className="w-full border-2 border-gray-200 hover:border-cargo-300 text-gray-600
                  py-2.5 rounded-xl text-sm font-medium transition-colors">
                                ← Panelime Dön
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Teklif Modal */}
            {teklifModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => setTeklifModal(false)} />
                    <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                        <h3 className="font-baloo font-bold text-lg text-gray-800 mb-4">
                            {benimTeklifim ? 'Teklifi Güncelle' : 'Teklif Ver'}
                        </h3>
                        <form onSubmit={handleSubmit(handleTeklifGonder)} className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1">
                                    Teklif Fiyatı (₺) *
                                </label>
                                <input type="number" placeholder="12000" step="0.01" min="1"
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm
                    focus:border-cargo-300 outline-none"
                                    {...register('teklif_fiyat', { required: true, min: 1 })} />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1">
                                    Tahmini Teslim Süresi
                                </label>
                                <input type="text" placeholder="Örn: 2 gün"
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm
                    focus:border-cargo-300 outline-none"
                                    {...register('tahmini_sure')} />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1">
                                    Mesaj (opsiyonel)
                                </label>
                                <textarea rows={3} placeholder="İşveren için notunuz..."
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm
                    focus:border-cargo-300 outline-none resize-none"
                                    {...register('mesaj')} />
                            </div>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setTeklifModal(false)}
                                    className="flex-1 border-2 border-gray-200 text-gray-600 py-2.5 rounded-xl
                    text-sm font-medium hover:border-cargo-300 transition-colors">
                                    İptal
                                </button>
                                <button type="submit" disabled={gonderiliyor}
                                    className="flex-1 bg-cargo-300 hover:bg-cargo-400 disabled:opacity-60 text-white py-2.5
                    rounded-xl font-baloo font-bold transition-colors">
                                    {gonderiliyor ? 'Gönderiliyor...' : benimTeklifim ? 'Güncelle' : 'Gönder'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Değerlendirme Modal */}
            {degerModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => setDegerModal(false)} />
                    <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                        <h3 className="font-baloo font-bold text-lg text-gray-800 mb-1">{karsiTaraf} Değerlendir</h3>
                        <p className="text-xs text-gray-400 mb-4">"{ilan.baslik}" işi için puanınızı seçin.</p>
                        <form onSubmit={handleDeger(handleDegerGonder)} className="space-y-4">
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <button type="button" key={n} onClick={() => setPuan(n)}
                                        aria-label={`${n} puan`}
                                        className={`text-3xl transition-transform hover:scale-110 ${n <= puan ? '' : 'grayscale opacity-40'}`}>
                                        ⭐
                                    </button>
                                ))}
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1">Yorum (opsiyonel)</label>
                                <textarea rows={3} placeholder="Deneyiminizi paylaşın..."
                                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm
                    focus:border-cargo-300 outline-none resize-none"
                                    {...regDeger('yorum')} />
                            </div>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setDegerModal(false)}
                                    className="flex-1 border-2 border-gray-200 text-gray-600 py-2.5 rounded-xl
                    text-sm font-medium hover:border-cargo-300 transition-colors">
                                    İptal
                                </button>
                                <button type="submit" disabled={gonderiliyor}
                                    className="flex-1 bg-cargo-300 hover:bg-cargo-400 disabled:opacity-60 text-white py-2.5
                    rounded-xl font-baloo font-bold transition-colors">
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
