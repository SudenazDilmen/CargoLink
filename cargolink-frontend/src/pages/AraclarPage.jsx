import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { araclarAPI, aracEkleAPI, aracGuncelleAPI } from '../api/araclar.api';

const TURLER = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];
const bosForm = { plaka: '', arac_turu: 'Tir', kapasite_ton: '', marka: '', model_yili: '', notlar: '' };

export default function AraclarPage() {
    const [arama] = useSearchParams();
    const ilkKurulum = arama.get('ilk') === '1';
    const [araclar, setAraclar] = useState(null);
    const [form, setForm] = useState(bosForm);
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');
    const [mesgul, setMesgul] = useState(false);

    const yukle = useCallback(async () => {
        try {
            const res = await araclarAPI();
            setAraclar(res.data.veri);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Araçlar alınamadı.');
        }
    }, []);

    useEffect(() => { yukle(); }, [yukle]);

    const ekle = async (e) => {
        e.preventDefault();
        setHata(''); setBilgi(''); setMesgul(true);
        try {
            const res = await aracEkleAPI({ ...form, kapasite_ton: Number(form.kapasite_ton), model_yili: form.model_yili ? Number(form.model_yili) : null });
            setBilgi(res.data.mesaj);
            setForm(bosForm);
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Araç eklenemedi.');
        } finally {
            setMesgul(false);
        }
    };

    const aktifDegistir = async (a) => {
        setHata(''); setBilgi('');
        try {
            await aracGuncelleAPI(a.id, { aktif: !a.aktif });
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Güncellenemedi.');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                <div className="mb-2 flex items-center justify-between gap-3">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">Araçlarım</h1>
                    <Link to="/filo" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-white">🗺️ Filo haritası</Link>
                </div>
                {ilkKurulum && (
                    <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                        🎉 Hesabınız oluşturuldu. Şirketinizin araçlarını buradan ekleyin; her araç için ruhsat, trafik sigortası, muayene ve taşıt kartı belgelerini Belge Merkezi'nden yüklersiniz.
                    </p>
                )}
                <p className="mb-5 text-sm text-slate-500">
                    Her aracın ruhsat, trafik sigortası ve muayene belgesi ayrı ayrı doğrulanır. Yalnızca <strong>onaylı</strong> araçlar işlere atanabilir.
                    Belgeleri <Link to="/belgelerim" className="underline">Belgelerim</Link> sayfasından yükleyin.
                </p>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {bilgi && <p className="mb-3 text-sm text-emerald-700">{bilgi}</p>}

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    {!araclar ? <p className="text-sm text-slate-500">Yükleniyor…</p> : araclar.length === 0 ? (
                        <p className="text-sm text-slate-500">Henüz araç yok.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {araclar.map((a) => (
                                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">{a.plaka} <span className="font-normal text-slate-500">· {a.arac_turu} · {a.kapasite_ton} ton{(a.marka || a.model_yili) && ` · ${[a.marka, a.model_yili].filter(Boolean).join(' ')}`}</span></p>
                                        {a.notlar && <p className="text-[11px] text-slate-500">{a.notlar}</p>}
                                        {a.aktif_isler.length > 0 && (
                                            <p className="text-[11px] text-slate-500">Şu an: {a.aktif_isler.map((i) => (
                                                <Link key={i.id} to={`/ilanlar/${i.id}`} className="underline">{i.baslik}</Link>
                                            ))}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {!a.aktif ? <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs text-slate-700">Pasif</span>
                                            : a.onaylandi ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✅ Onaylı</span>
                                                : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">⏳ Belge bekliyor</span>}
                                        <button onClick={() => aktifDegistir(a)} className="text-xs font-medium text-slate-700 underline">
                                            {a.aktif ? 'Pasife al' : 'Aktifleştir'}
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <form onSubmit={ekle} className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="font-baloo text-lg font-bold text-slate-950">Yeni araç ekle</h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <input required placeholder="Plaka (34 ABC 123)" value={form.plaka}
                            onChange={(e) => setForm({ ...form, plaka: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase" />
                        <select value={form.arac_turu} onChange={(e) => setForm({ ...form, arac_turu: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                            {TURLER.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                        </select>
                        <input required type="number" step="0.1" min="0.1" max="100" placeholder="Kapasite (ton)" value={form.kapasite_ton}
                            onChange={(e) => setForm({ ...form, kapasite_ton: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <input placeholder="Marka (isteğe bağlı)" maxLength={60} value={form.marka}
                            onChange={(e) => setForm({ ...form, marka: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <input type="number" min="1980" max="2100" placeholder="Model yılı" value={form.model_yili}
                            onChange={(e) => setForm({ ...form, model_yili: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <input placeholder="Not (isteğe bağlı)" maxLength={500} value={form.notlar}
                            onChange={(e) => setForm({ ...form, notlar: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    </div>
                    <button disabled={mesgul} className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
                        {mesgul ? 'Ekleniyor…' : 'Aracı ekle'}
                    </button>
                </form>
            </main>
        </div>
    );
}
