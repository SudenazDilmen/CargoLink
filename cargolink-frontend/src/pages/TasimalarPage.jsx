import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { sirketTasimalariAPI } from '../api/sirket.api';

const ASAMA = {
    yukleme_bekleniyor: 'Yükleme bekleniyor', yukleniyor: 'Yükleniyor', tasima_basladi: 'Taşıma başladı',
    yolda: 'Yolda', teslimat_noktasinda: 'Teslimat noktasında', teslim_edildi: 'Teslim edildi',
};

export default function TasimalarPage() {
    const [liste, setListe] = useState(null);
    const [hata, setHata] = useState('');
    const [filtre, setFiltre] = useState('devam');

    useEffect(() => {
        sirketTasimalariAPI().then((r) => setListe(r.data.veri)).catch((e) => setHata(e.response?.data?.mesaj || 'Taşımalar alınamadı.'));
    }, []);

    const gosterilen = (liste ?? []).filter((t) => filtre === 'hepsi' || (filtre === 'devam' ? t.durum !== 'teslim_edildi' : t.durum === 'teslim_edildi'));
    const sekme = (k, e) => (
        <button onClick={() => setFiltre(k)} className={`rounded-full px-3 py-1 text-xs font-medium ${filtre === k ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 border border-slate-300'}`}>{e}</button>
    );

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <h1 className="mb-1 font-baloo text-2xl font-bold text-slate-950">Taşımalar</h1>
                <p className="mb-4 text-sm text-slate-500">Şirketinizin kabul edilmiş teklifleri sonucu yürüttüğü taşımalar. Araç ve sürücü ataması için ilan sayfasını açın.</p>
                <div className="mb-4 flex gap-2">{sekme('devam', 'Devam eden')}{sekme('biten', 'Teslim edilen')}{sekme('hepsi', 'Hepsi')}</div>
                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {!liste && !hata && <p className="text-sm text-slate-500">Yükleniyor…</p>}
                {liste && gosterilen.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Bu görünümde taşıma yok.</p>}
                <ul className="space-y-3">
                    {gosterilen.map((t) => (
                        <li key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <p className="font-semibold text-slate-900">{t.baslik}</p>
                                    <p className="text-sm text-slate-600">{t.cikis} → {t.varis} · {t.yuk_turu} · {t.tonaj} ton</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Araç: {t.arac ? `${t.arac.plaka} (${String(t.arac.arac_turu).replace('_', ' ')})` : <span className="font-medium text-amber-700">atanmadı</span>}
                                        {' · '}Sürücü: {t.surucu ?? <span className="text-slate-400">atanmadı</span>}
                                        {' · '}Teslim: {new Date(t.teslim_tarihi).toLocaleDateString('tr-TR')}
                                    </p>
                                </div>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{ASAMA[t.durum]}</span>
                            </div>
                            <Link to={`/ilanlar/${t.ilan_id}`} className="mt-3 inline-block text-sm font-medium text-slate-800 underline">Taşımayı aç</Link>
                        </li>
                    ))}
                </ul>
            </main>
        </div>
    );
}
