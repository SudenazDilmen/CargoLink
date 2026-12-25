import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../hooks/useAuth';
import Navbar from '../components/Navbar';
import { profilGetirAPI, profilGuncelleAPI } from '../api/profil.api';

const ARAC_TIPLERI = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];
const aracAdi = (t) => t.replace(/_/g, ' ');

const inputClass =
    'w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none transition-colors focus:border-slate-700 focus:ring-2 focus:ring-slate-200';
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700';

export default function ProfilPage() {
    const { kullanici, girisYap } = useAuth();
    const [profil, setProfil] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [kaydediliyor, setKaydediliyor] = useState(false);
    const [basari, setBasari] = useState(false);
    const [hata, setHata] = useState('');
    const { register, handleSubmit, reset } = useForm();

    const formuDoldur = (p) => {
        reset({
            ad: p.ad,
            soyad: p.soyad,
            telefon: p.telefon || '',
            arac_turu: p.tasiyici_profil?.arac_turu || 'Tir',
            kapasite_ton: p.tasiyici_profil?.kapasite_ton ?? '',
            plaka: p.tasiyici_profil?.plaka || '',
            deneyim_yili: p.tasiyici_profil?.deneyim_yili ?? 0,
        });
    };

    useEffect(() => {
        let iptal = false;
        (async () => {
            try {
                const res = await profilGetirAPI();
                if (iptal) return;
                setProfil(res.data.veri);
                formuDoldur(res.data.veri);
            } catch (err) {
                if (!iptal) setHata(err.response?.data?.mesaj || 'Profil bilgileri yüklenemedi.');
            } finally {
                if (!iptal) setYukleniyor(false);
            }
        })();
        return () => { iptal = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const onSubmit = async (data) => {
        setKaydediliyor(true);
        setHata('');
        setBasari(false);
        try {
            const res = await profilGuncelleAPI(data);
            const yeni = res.data.veri;
            setProfil(yeni);
            formuDoldur(yeni);
            // Navbar ve diğer sayfalar güncel adı göstersin diye oturum bilgisini yenile
            girisYap(localStorage.getItem('token'), {
                ...kullanici,
                ad: yeni.ad,
                soyad: yeni.soyad,
                telefon: yeni.telefon,
            });
            setBasari(true);
            setTimeout(() => setBasari(false), 3000);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Profil güncellenemedi.');
        } finally {
            setKaydediliyor(false);
        }
    };

    if (!kullanici) return null;

    const isverenMi = kullanici.rol === 'isveren';
    const tasiyiciMi = kullanici.rol === 'tasiyici';
    const p = profil?.tasiyici_profil;
    const tamAd = profil ? `${profil.ad} ${profil.soyad}` : `${kullanici.ad || ''} ${kullanici.soyad || ''}`.trim();

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />

            <div className="mx-auto max-w-2xl px-4 py-8">
                <h1 className="mb-6 font-baloo text-2xl font-bold text-slate-950">Profilim</h1>

                {yukleniyor ? (
                    <p className="py-12 text-center text-sm text-slate-500">Yükleniyor...</p>
                ) : !profil ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {hata || 'Profil bilgileri yüklenemedi.'}
                    </div>
                ) : (
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <div className="mb-6 flex items-center gap-5">
                                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-950">
                                    <span className="font-baloo text-2xl font-bold text-white">
                                        {tamAd[0]?.toUpperCase()}
                                    </span>
                                </div>

                                <div className="min-w-0">
                                    <h2 className="font-baloo text-xl font-bold text-slate-950">{tamAd}</h2>
                                    <p className="break-words text-sm text-slate-600">{profil.email}</p>
                                    <span
                                        className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                                            isverenMi ? 'bg-slate-100 text-slate-900' : 'bg-blue-50 text-blue-900'
                                        }`}
                                    >
                                        {isverenMi ? '🏢 İşveren' : '🚛 Taşıyıcı'}
                                    </span>
                                </div>
                            </div>

                            {basari && (
                                <div className="mb-4 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-900">
                                    ✅ Profil başarıyla güncellendi.
                                </div>
                            )}
                            {hata && (
                                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                                    {hata}
                                </div>
                            )}

                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="ad" className={labelClass}>Ad</label>
                                        <input id="ad" className={inputClass} {...register('ad', { required: true })} />
                                    </div>
                                    <div>
                                        <label htmlFor="soyad" className={labelClass}>Soyad</label>
                                        <input id="soyad" className={inputClass} {...register('soyad', { required: true })} />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="telefon" className={labelClass}>Telefon</label>
                                    <input
                                        id="telefon"
                                        placeholder="05XX XXX XXXX"
                                        className={inputClass}
                                        {...register('telefon', { required: true })}
                                    />
                                </div>

                                <div>
                                    <label htmlFor="email" className={labelClass}>E-posta</label>
                                    <input
                                        id="email"
                                        disabled
                                        value={profil.email}
                                        className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-600"
                                    />
                                    <p className="mt-1 text-xs text-slate-500">E-posta değiştirilemez</p>
                                </div>
                            </div>
                        </div>

                        {tasiyiciMi && p && (
                            <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <h3 className="mb-4 font-baloo text-base font-bold text-slate-950">{p.plaka ? '🚛 Araç Bilgileri' : '🚛 Deneyim'}</h3>

                                <div className="grid grid-cols-2 gap-4">
                                    {p.plaka && (
                                        <>
                                    <div>
                                        <label htmlFor="arac_turu" className={labelClass}>Araç tipi</label>
                                        <select id="arac_turu" className={inputClass} {...register('arac_turu')}>
                                            {ARAC_TIPLERI.map((t) => (
                                                <option key={t} value={t}>{aracAdi(t)}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="kapasite_ton" className={labelClass}>Kapasite (ton)</label>
                                        <input
                                            id="kapasite_ton"
                                            type="number"
                                            min="0.1"
                                            max="100"
                                            step="0.1"
                                            className={inputClass}
                                            {...register('kapasite_ton', { required: true })}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="plaka" className={labelClass}>Plaka</label>
                                        <input id="plaka" className={inputClass} {...register('plaka', { required: true })} />
                                    </div>
                                        </>
                                    )}
                                    <div>
                                        <label htmlFor="deneyim_yili" className={labelClass}>Deneyim (yıl)</label>
                                        <input
                                            id="deneyim_yili"
                                            type="number"
                                            min="0"
                                            max="60"
                                            className={inputClass}
                                            {...register('deneyim_yili')}
                                        />
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-slate-600">Ortalama puan:</span>
                                        <span className="text-sm font-semibold text-slate-950">
                                            {p.ortalama_puan > 0 ? `⭐ ${p.ortalama_puan.toFixed(1)}` : 'Henüz puan yok'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-slate-600">Onay durumu:</span>
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                                p.onaylandi ? 'bg-slate-100 text-slate-900' : 'bg-amber-50 text-amber-900'
                                            }`}
                                        >
                                            {p.onaylandi ? '✅ Onaylı' : '⏳ Onay bekliyor'}
                                        </span>
                                        <Link to="/belgelerim" className="text-xs font-medium text-slate-700 underline">Belge Merkezi</Link>
                                    </div>
                                </div>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={kaydediliyor}
                            className="rounded-xl bg-slate-950 px-6 py-2.5 font-baloo font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                        >
                            {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
