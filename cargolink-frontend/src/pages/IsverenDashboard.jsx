import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { gonderilenIsteklerAPI } from '../api/istekler.api';
import Navbar from '../components/Navbar';

const DURUM_STIL = {
    beklemede: 'bg-amber-100 text-amber-900',
    tasiyici_onayladi: 'bg-blue-100 text-blue-800',
    kabul_edildi: 'bg-emerald-100 text-emerald-800',
    reddedildi: 'bg-red-100 text-red-700',
};
const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;

// İşveren paneli: taşıyıcılara gönderilen iş istekleri ve durumları (ilan yayınlama yoktur)
export default function IsverenDashboard() {
    const [istekler, setIstekler] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hata, setHata] = useState('');

    useEffect(() => {
        gonderilenIsteklerAPI()
            .then((r) => setIstekler(r.data.veri || []))
            .catch((e) => setHata(e.response?.data?.mesaj || 'İstekler alınamadı.'))
            .finally(() => setYukleniyor(false));
    }, []);

    const kapali = (i) => i.ilan_durum === 'iptal' && i.durum !== 'kabul_edildi';
    const sayi = (f) => istekler.filter(f).length;
    const stats = [
        ['Gönderilen', istekler.length],
        ['Yanıt bekleyen', sayi((i) => i.durum === 'beklemede' && !kapali(i))],
        ['Onayınızı bekleyen', sayi((i) => i.durum === 'tasiyici_onayladi' && !kapali(i))],
        ['Başlayan / biten iş', sayi((i) => i.durum === 'kabul_edildi')],
    ];

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
                    <h1 className="text-3xl font-bold tracking-tight text-slate-950">Gönderdiğim istekler</h1>
                    <Link to="/tasiyicilar" className="rounded-md bg-slate-900 px-4 py-2.5 font-semibold text-white transition-colors hover:bg-slate-700">
                        Taşıyıcı bul ve istek gönder
                    </Link>
                </header>

                <dl aria-label="İstek özeti" className="my-6 grid grid-cols-2 gap-y-5 rounded-lg border border-slate-200 bg-white py-4 sm:grid-cols-4 sm:divide-x sm:divide-slate-200">
                    {stats.map(([etiket, deger]) => (
                        <div key={etiket} className="px-5">
                            <dt className="text-sm font-medium text-slate-700">{etiket}</dt>
                            <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">{yukleniyor ? '—' : deger}</dd>
                        </div>
                    ))}
                </dl>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}

                <section aria-label="İstek listesi" className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    {yukleniyor ? (
                        <div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-transparent" /></div>
                    ) : istekler.length === 0 ? (
                        <div className="py-16 text-center">
                            <p className="font-semibold text-slate-900">Henüz bir taşıyıcıya istek göndermediniz</p>
                            <Link to="/tasiyicilar" className="mt-3 inline-block text-sm font-medium text-slate-900 hover:underline">Taşıyıcılara göz atın →</Link>
                        </div>
                    ) : (
                        <ul className="divide-y divide-slate-200">
                            {istekler.map((i) => (
                                <li key={i.teklif_id}>
                                    <Link to={i.durum === 'kabul_edildi' ? `/ilanlar/${i.ilan_id}` : `/istekler/${i.ilan_id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50">
                                        <div className="min-w-0">
                                            <p className="text-base font-semibold text-slate-950">{i.baslik}</p>
                                            <p className="text-sm text-slate-700">{i.cikis_sehri} → {i.varis_sehri} · {i.yuk_turu} · {i.tonaj} ton · {tl(i.fiyat)}</p>
                                            <p className="mt-0.5 text-xs text-slate-500">Taşıyıcı: {i.tasiyici}</p>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${kapali(i) ? 'bg-slate-200 text-slate-700' : DURUM_STIL[i.durum]}`}>{kapali(i) ? 'Kapandı' : i.durum_etiket}</span>
                                            {i.okunmamis_mesaj > 0 && <span className="rounded-full bg-red-700 px-2 py-0.5 text-[11px] font-medium text-white">{i.okunmamis_mesaj} yeni mesaj</span>}
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </main>
        </div>
    );
}
