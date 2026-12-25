import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { kurumsalOzetAPI } from '../api/sirket.api';

function Kart({ baslik, deger, alt, to, uyari }) {
    const icerik = (
        <div className={`rounded-2xl border bg-white p-5 shadow-sm ${uyari ? 'border-amber-300' : 'border-slate-200'}`}>
            <p className="text-xs font-medium text-slate-500">{baslik}</p>
            <p className="mt-1 font-baloo text-3xl font-bold text-slate-950">{deger}</p>
            {alt && <p className={`mt-1 text-xs ${uyari ? 'text-amber-800' : 'text-slate-500'}`}>{alt}</p>}
        </div>
    );
    return to ? <Link to={to} className="block transition hover:-translate-y-0.5">{icerik}</Link> : icerik;
}

export default function KurumsalPanelPage() {
    const [o, setO] = useState(null);
    const [hata, setHata] = useState('');

    useEffect(() => {
        kurumsalOzetAPI().then((r) => setO(r.data.veri)).catch((e) => setHata(e.response?.data?.mesaj || 'Özet alınamadı.'));
    }, []);

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-baloo text-2xl font-bold text-slate-950">Kurumsal Panel</h1>
                        {o && <p className="text-sm text-slate-500">{o.sirket.unvan}</p>}
                    </div>
                    {o && (o.sirket.onaylandi
                        ? <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">✅ Onaylı şirket</span>
                        : <Link to="/belgelerim" className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">⏳ Onay bekliyor · belgeleri tamamla</Link>)}
                </div>
                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {!o && !hata && <p className="text-sm text-slate-500">Yükleniyor…</p>}
                {o && (
                    <>
                        {o.arac.aktif === 0 && (
                            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                Henüz araç eklemediniz. Teklif verebilmek ve işlere araç atayabilmek için önce <Link to="/araclar" className="font-semibold underline">şirket araçlarınızı</Link> ekleyin.
                            </div>
                        )}
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <Kart baslik="Aktif araç" deger={o.arac.aktif} alt={`${o.arac.onayli} tanesi onaylı`} to="/araclar" uyari={o.arac.aktif > o.arac.onayli} />
                            <Kart baslik="Devam eden taşıma" deger={o.tasima.devam_eden} alt={o.tasima.atanmamis > 0 ? `${o.tasima.atanmamis} taşımaya araç atanmadı` : 'Tümüne araç atanmış'} to="/tasimalar" uyari={o.tasima.atanmamis > 0} />
                            <Kart baslik="Tamamlanan taşıma" deger={o.tasima.tamamlanan} to="/tasimalar" />
                            <Kart baslik="Bekleyen teklif" deger={o.teklif.bekleyen} alt="Cevap bekleyen tekliflerimiz" to="/ilanlar" />
                            <Kart baslik="Kabul edilen teklif" deger={o.teklif.kabul_edilen} />
                            <Kart baslik="Süresi yaklaşan belge" deger={o.belge.suresi_yaklasan} alt="30 gün içinde dolacak" to="/belge-kayitlari" uyari={o.belge.suresi_yaklasan > 0} />
                            <Kart baslik="Süresi dolmuş / reddedilen" deger={o.belge.suresi_dolmus + o.belge.reddedilen} alt={`${o.belge.suresi_dolmus} dolmuş · ${o.belge.reddedilen} reddedilmiş`} to="/belge-kayitlari" uyari={o.belge.suresi_dolmus + o.belge.reddedilen > 0} />
                        </div>
                        <p className="mt-4 text-[11px] text-slate-400">Sayılar yalnızca aktif şirketinize aittir; para tutarları bu ekranda gösterilmez.</p>
                    </>
                )}
            </main>
        </div>
    );
}
