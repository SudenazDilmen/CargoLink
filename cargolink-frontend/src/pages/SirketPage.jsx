import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import EkipBolumu from '../components/EkipBolumu';
import { sirketGetirAPI, sirketGuncelleAPI } from '../api/sirket.api';

const YONETEBILIR = ['sahip', 'yonetici'];

export default function SirketPage() {
    const [veri, setVeri] = useState(null);
    const [form, setForm] = useState({});
    const [hata, setHata] = useState('');
    const [basari, setBasari] = useState('');
    const [kaydediyor, setKaydediyor] = useState(false);

    const yukle = useCallback(async () => {
        try {
            const res = await sirketGetirAPI();
            setVeri(res.data.veri);
            const s = res.data.veri.sirket;
            setForm({ unvan: s.unvan || '', vergi_no: s.vergi_no || '', vergi_dairesi: s.vergi_dairesi || '', adres: s.adres || '', telefon: s.telefon || '', eposta: s.eposta || '', sehir: s.sehir || '', yetki_belge_no: s.yetki_belge_no || '' });
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Şirket bilgileri alınamadı.');
        }
    }, []);

    useEffect(() => { yukle(); }, [yukle]);

    const degistir = (alan) => (e) => setForm((f) => ({ ...f, [alan]: e.target.value }));

    const kaydet = async (e) => {
        e.preventDefault();
        setHata(''); setBasari(''); setKaydediyor(true);
        try {
            const govde = { ...form };
            if (veri.sirket.vergi_no) delete govde.vergi_no; // kayıtlı vergi numarası buradan değiştirilmez
            const res = await sirketGuncelleAPI(govde);
            setVeri(res.data.veri);
            setBasari('Şirket bilgileri kaydedildi.');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Kaydedilemedi.');
        } finally {
            setKaydediyor(false);
        }
    };

    const yonetebilir = veri && YONETEBILIR.includes(veri.benim_rolum);
    const input = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">{veri?.sirket?.tur === 'kurumsal' ? 'Şirket Ayarları' : 'Şirketim'}</h1>
                    {veri && (veri.sirket.onaylandi
                        ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">✅ Onaylı şirket</span>
                        : <Link to="/belgelerim" className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">⏳ Onay bekliyor · belgeleri tamamla</Link>)}
                </div>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {basari && <p className="mb-3 text-sm text-emerald-700">{basari}</p>}

                {veri && (
                    <>
                        <form onSubmit={kaydet} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="mb-4 text-sm font-semibold text-slate-950">Şirket bilgileri</h2>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="text-xs text-slate-600 sm:col-span-2">Unvan
                                    <input className={input} value={form.unvan} onChange={degistir('unvan')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600">Vergi no
                                    <input className={input} value={form.vergi_no} onChange={degistir('vergi_no')} disabled={!yonetebilir || !!veri.sirket.vergi_no} maxLength={10} />
                                </label>
                                <label className="text-xs text-slate-600">Vergi dairesi
                                    <input className={input} value={form.vergi_dairesi} onChange={degistir('vergi_dairesi')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600 sm:col-span-2">Adres
                                    <input className={input} value={form.adres} onChange={degistir('adres')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600">Telefon
                                    <input className={input} value={form.telefon} onChange={degistir('telefon')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600">Şirket e-postası
                                    <input type="email" className={input} value={form.eposta} onChange={degistir('eposta')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600">Şehir
                                    <input className={input} value={form.sehir} onChange={degistir('sehir')} disabled={!yonetebilir} />
                                </label>
                                <label className="text-xs text-slate-600">Yetki belgesi no
                                    <input className={input} value={form.yetki_belge_no} onChange={degistir('yetki_belge_no')} disabled={!yonetebilir} />
                                </label>
                            </div>
                            {yonetebilir
                                ? <button disabled={kaydediyor} className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">{kaydediyor ? 'Kaydediliyor...' : 'Kaydet'}</button>
                                : <p className="mt-3 text-xs text-slate-500">Şirket bilgilerini yalnızca şirket sahibi ve yöneticiler değiştirebilir.</p>}
                            <p className="mt-3 text-[11px] text-slate-400">Vergi numarasında biçim ve sağlama basamağı denetlenir; GİB kaydı sorgulanmaz. Vergi levhası ve ticaret sicil belgesi yönetici tarafından incelenir.</p>
                        </form>

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <div>
                                <h2 className="text-sm font-semibold text-slate-950">📄 Belge Merkezi</h2>
                                <p className="text-xs text-slate-500">Şirket, araç ve sürücü belgeleri ile onay durumu tek ekranda.</p>
                            </div>
                            <Link to="/belgelerim" className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">Belge Merkezi'ne git</Link>
                        </div>

                        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h2 className="mb-3 text-sm font-semibold text-slate-950">Araçlar ({veri.araclar.length})</h2>
                            <ul className="divide-y divide-slate-100">
                                {veri.araclar.map((a) => (
                                    <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                                        <span className="font-medium text-slate-900">{a.plaka}</span>
                                        <span className="text-slate-500">{String(a.arac_turu).replace('_', ' ')} · {a.kapasite_ton} ton</span>
                                    </li>
                                ))}
                            </ul>
                            <Link to="/araclar" className="mt-2 inline-block text-xs font-medium text-slate-700 underline">Araçları yönet</Link>
                        </div>

                        {veri.sirket.tur === 'kurumsal' && (
                            <EkipBolumu uyeler={veri.uyeler} benimRolum={veri.benim_rolum} yonetebilir={yonetebilir} onYenile={yukle} />
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
