import { useState, useEffect, useCallback } from 'react';
import { uygunTasiyicilarAPI, davetGonderAPI } from '../api/eslestirme.api';

const skorRenk = (s) =>
    s >= 75 ? { bar: 'bg-cargo-400', text: 'text-cargo-600', etiket: 'Çok uygun' }
        : s >= 55 ? { bar: 'bg-yellow-400', text: 'text-yellow-600', etiket: 'Uygun' }
            : { bar: 'bg-gray-300', text: 'text-gray-500', etiket: 'Kısmen uygun' };

const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;

export default function OnerilenTasiyicilar({ ilanId }) {
    const [liste, setListe] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hata, setHata] = useState('');
    const [acik, setAcik] = useState(null);
    const [gonderiliyor, setGonderiliyor] = useState(null);
    const [bilgi, setBilgi] = useState(null);

    const yukle = useCallback(async () => {
        setYukleniyor(true);
        setHata('');
        try {
            const res = await uygunTasiyicilarAPI(ilanId);
            setListe(res.data.veri || []);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Öneriler yüklenemedi.');
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId]);

    useEffect(() => { yukle(); }, [yukle]);

    const bildir = (type, text) => {
        setBilgi({ type, text });
        setTimeout(() => setBilgi(null), 3000);
    };

    const handleDavet = async (t) => {
        setGonderiliyor(t.tasiyici.id);
        try {
            await davetGonderAPI(ilanId, t.tasiyici.id);
            setListe((p) => p.map((x) => (x.tasiyici.id === t.tasiyici.id ? { ...x, davet_edildi: true } : x)));
            bildir('success', `${t.tasiyici.ad} ${t.tasiyici.soyad} davet edildi.`);
        } catch (err) {
            if (err.response?.status === 409) {
                setListe((p) => p.map((x) => (x.tasiyici.id === t.tasiyici.id ? { ...x, davet_edildi: true } : x)));
            }
            bildir('error', err.response?.data?.mesaj || 'Davet gönderilemedi.');
        } finally {
            setGonderiliyor(null);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-1">
                <h2 className="font-baloo font-bold text-lg text-gray-800">🎯 Önerilen Taşıyıcılar</h2>
                <button onClick={yukle}
                    className="text-xs text-cargo-500 hover:text-cargo-600 font-medium">
                    Yenile
                </button>
            </div>
            <p className="text-xs text-gray-400 mb-4">
                Kapasite, araç türü, puan, deneyim ve konuma göre 100 üzerinden puanlanır.
            </p>

            {bilgi && (
                <div className={`mb-3 text-xs font-medium px-3 py-2 rounded-lg
          ${bilgi.type === 'success' ? 'bg-cargo-50 text-cargo-700' : 'bg-red-50 text-red-600'}`}>
                    {bilgi.text}
                </div>
            )}

            {yukleniyor ? (
                <div className="flex justify-center py-8">
                    <div className="w-7 h-7 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : hata ? (
                <p className="text-sm text-red-500 text-center py-6">{hata}</p>
            ) : liste.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">
                    Bu yükü taşıyabilecek kapasitede kayıtlı taşıyıcı bulunamadı.
                </p>
            ) : (
                <div className="space-y-3">
                    {liste.map((t) => {
                        const renk = skorRenk(t.skor);
                        const ac = acik === t.tasiyici.id;
                        return (
                            <div key={t.tasiyici.id} className="border border-gray-100 rounded-xl p-4 hover:border-cargo-200 transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className="flex-shrink-0 w-14 text-center">
                                        <p className={`font-baloo font-bold text-2xl leading-none ${renk.text}`}>{t.skor}</p>
                                        <p className="text-[10px] text-gray-400 mt-1">/ 100</p>
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center flex-wrap gap-2">
                                            <p className="text-sm font-semibold text-gray-800">
                                                {t.tasiyici.ad} {t.tasiyici.soyad}
                                            </p>
                                            {t.profil.ortalama_puan > 0 && (
                                                <span className="text-xs font-medium text-yellow-600">⭐ {t.profil.ortalama_puan.toFixed(1)}</span>
                                            )}
                                            {t.bos_donus && (
                                                <span className="text-[11px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                                                    🔄 Boş dönüş
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            🚛 {t.profil.arac_adi} · {t.profil.kapasite_ton} ton
                                            {t.profil.deneyim_yili > 0 && ` · ${t.profil.deneyim_yili} yıl deneyim`}
                                        </p>
                                        <div className="h-1.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
                                            <div className={`h-full ${renk.bar} rounded-full`} style={{ width: `${t.skor}%` }} />
                                        </div>
                                    </div>

                                    <div className="flex-shrink-0">
                                        {t.teklif ? (
                                            <span className="text-xs bg-cargo-100 text-cargo-700 px-2.5 py-1.5 rounded-lg font-medium whitespace-nowrap">
                                                Teklif verdi · {tl(t.teklif.fiyat)}
                                            </span>
                                        ) : t.davet_edildi ? (
                                            <span className="text-xs text-gray-400 font-medium whitespace-nowrap">Davet edildi ✓</span>
                                        ) : (
                                            <button onClick={() => handleDavet(t)} disabled={gonderiliyor === t.tasiyici.id}
                                                className="text-xs bg-cargo-300 hover:bg-cargo-400 disabled:opacity-60 text-white
                          px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap">
                                                {gonderiliyor === t.tasiyici.id ? '...' : 'Davet Et'}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <button onClick={() => setAcik(ac ? null : t.tasiyici.id)}
                                    className="text-[11px] text-cargo-500 hover:text-cargo-600 font-medium mt-2">
                                    {ac ? '▲ Gizle' : `▼ Neden önerildi? (${renk.etiket})`}
                                </button>

                                {ac && (
                                    <div className="mt-2 space-y-1">
                                        <ul className="text-xs text-gray-600 space-y-1">
                                            {t.sebepler.map((s) => (
                                                <li key={s} className="flex gap-1.5"><span className="text-cargo-400">•</span>{s}</li>
                                            ))}
                                        </ul>
                                        <p className="text-[11px] text-gray-400 pt-1">
                                            Konum {t.puan_detay.konum}/{t.agirlik.konum} · Araç {t.puan_detay.arac}/{t.agirlik.arac} ·
                                            Kapasite {t.puan_detay.kapasite}/{t.agirlik.kapasite} · Puan {t.puan_detay.puan}/{t.agirlik.puan} ·
                                            Deneyim {t.puan_detay.deneyim}/{t.agirlik.deneyim}
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
