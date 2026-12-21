import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { gorevlerimAPI } from '../api/araclar.api';

const ASAMA = {
    yukleme_bekleniyor: 'Yükleme bekleniyor', yukleniyor: 'Yükleniyor', tasima_basladi: 'Taşıma başladı',
    yolda: 'Yolda', teslimat_noktasinda: 'Teslimat noktasında', teslim_edildi: 'Teslim edildi',
};

export default function GorevlerimPage() {
    const [gorevler, setGorevler] = useState(null);
    const [belge, setBelge] = useState(null);   // { belge_onayli, eksikler }
    const [hata, setHata] = useState('');

    useEffect(() => {
        gorevlerimAPI()
            .then((res) => { setGorevler(res.data.veri.gorevler); setBelge(res.data.veri); })
            .catch((err) => setHata(err.response?.data?.mesaj || 'Görevler alınamadı.'));
    }, []);

    const aktif = gorevler?.filter((g) => g.ilan_durum === 'eslesme') ?? [];
    const biten = gorevler?.filter((g) => g.ilan_durum !== 'eslesme') ?? [];

    const kart = (g) => (
        <li key={g.ilan_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <p className="font-semibold text-slate-900">{g.baslik}</p>
                    <p className="text-sm text-slate-600">{g.cikis} → {g.varis} · {g.yuk_turu} · {g.tonaj} ton</p>
                    <p className="text-xs text-slate-500">
                        Araç: {g.arac ? `${g.arac.plaka} (${g.arac.arac_turu})` : 'henüz atanmadı'} · Teslim: {new Date(g.teslim_tarihi).toLocaleDateString('tr-TR')}
                    </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{ASAMA[g.tasima_durumu]}</span>
            </div>
            <Link to={`/ilanlar/${g.ilan_id}`} className="mt-3 inline-block rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
                Aç · konum paylaş / aşama güncelle
            </Link>
        </li>
    );

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                <h1 className="font-baloo text-2xl font-bold text-slate-950">Görevlerim</h1>
                <p className="mb-5 text-sm text-slate-500">Size atanan taşımalar. İşi açıp telefonunuzdan konum paylaşabilir ve taşıma aşamasını ilerletebilirsiniz.</p>
                {belge && !belge.belge_onayli && (
                    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        ⏳ Size yeni iş atanabilmesi için belgelerinizin onaylanması gerekiyor. Eksik / onaysız: <strong>{belge.eksikler.join(', ')}</strong>.{' '}
                        <Link to="/belgelerim" className="font-medium underline">Belge Merkezi'ne git</Link>
                    </div>
                )}
                {hata && <p className="text-sm text-red-600">{hata}</p>}
                {!gorevler && !hata && <p className="text-sm text-slate-500">Yükleniyor…</p>}
                {gorevler && aktif.length === 0 && <p className="rounded-xl bg-white p-4 text-sm text-slate-600 shadow-sm">Şu an size atanmış devam eden görev yok.</p>}
                <ul className="space-y-3">{aktif.map(kart)}</ul>
                {biten.length > 0 && (
                    <>
                        <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">Tamamlananlar</h2>
                        <ul className="space-y-3 opacity-80">{biten.map(kart)}</ul>
                    </>
                )}
            </main>
        </div>
    );
}
