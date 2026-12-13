import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { benimIlanlarimAPI, ilanSilAPI } from '../api/ilanlar.api';
import Navbar from '../components/Navbar';

const DURUM_STYLE = {
    aktif: 'bg-slate-100 text-slate-900',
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

export default function IsverenDashboard() {
    const [ilanlar, setIlanlar] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);

    useEffect(() => {
        const getIlanlar = async () => {
            try {
                const res = await benimIlanlarimAPI();
                setIlanlar(res.data.veri || []);
            } catch (err) {
                console.error('İlanlar yüklenemedi:', err);
            } finally {
                setYukleniyor(false);
            }
        };

        getIlanlar();
    }, []);

    const handleSil = async (id) => {
        if (!window.confirm('Bu ilanı silmek istediğinize emin misiniz?')) return;

        try {
            await ilanSilAPI(id);
            setIlanlar((prev) => prev.filter((i) => i.id !== id));
        } catch {
            window.alert('İlan silinemedi.');
        }
    };

    const stats = [
        {
            label: 'Toplam',
            value: ilanlar.length,
        },
        {
            label: 'Aktif',
            value: ilanlar.filter((i) => i.durum === 'aktif').length,
        },
        {
            label: 'Eşleşti',
            value: ilanlar.filter((i) => i.durum === 'eslesme').length,
        },
        {
            label: 'Tamamlandı',
            value: ilanlar.filter((i) => i.durum === 'tamamlandi').length,
        },
    ];

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
                    <h1 className="text-3xl font-bold tracking-tight text-slate-950">İlanlarım</h1>
                    <Link to="/ilanlar/olustur"
                        className="rounded-md bg-slate-900 px-4 py-2.5 font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                        Yeni İlan Oluştur
                    </Link>
                </header>

                <dl aria-label="İlan özeti" className="my-6 grid grid-cols-2 gap-y-5 rounded-lg border border-slate-200 bg-white py-4 sm:grid-cols-4 sm:divide-x sm:divide-slate-200">
                    {stats.map(({ label, value }) => (
                        <div key={label} className="px-5">
                            <dt className="text-sm font-medium text-slate-700">{label}</dt>
                            <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">
                                {yukleniyor ? '—' : value}
                            </dd>
                        </div>
                    ))}
                </dl>

                <section aria-label="İlan listesi" className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    {yukleniyor ? (
                        <div className="flex justify-center py-16">
                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-600 border-t-transparent" />
                        </div>
                    ) : ilanlar.length === 0 ? (
                        <div className="py-16 text-center">
                            <p className="font-semibold text-slate-900">
                                Henüz ilan açmadınız
                            </p>
                            <Link
                                to="/ilanlar/olustur"
                                className="mt-3 inline-block text-sm font-medium text-slate-900 hover:underline"
                            >
                                İlk ilanınızı oluşturun →
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[44rem] text-sm">
                                <thead>
                                    <tr className="bg-slate-100">
                                        <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">
                                            Başlık
                                        </th>
                                        <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">
                                            Güzergâh
                                        </th>
                                        <th scope="col" className="px-5 py-3 text-center text-sm font-semibold text-slate-900">
                                            Durum
                                        </th>
                                        <th scope="col" className="px-5 py-3 text-center text-sm font-semibold text-slate-900">
                                            Teklif
                                        </th>
                                        <th scope="col" className="px-5 py-3 text-right text-sm font-semibold text-slate-900">
                                            İşlem
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {ilanlar.map((ilan) => (
                                        <tr
                                            key={ilan.id}
                                            className="border-t border-slate-200 transition-colors hover:bg-slate-100"
                                        >
                                            <td className="px-5 py-4">
                                                <Link
                                                    to={`/ilanlar/${ilan.id}`}
                                                    className="text-base font-semibold text-slate-950 underline-offset-4 hover:underline"
                                                >
                                                    {ilan.baslik}
                                                </Link>
                                                <p className="mt-0.5 text-sm text-slate-700">
                                                    {ilan.yuk_turu} · {ilan.tonaj}t
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-700">
                                                {ilan.cikis_sehri} → {ilan.varis_sehri}
                                            </td>

                                            <td className="px-5 py-4 text-center">
                                                <span className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-medium ${
                                                    DURUM_STYLE[ilan.durum] || 'bg-slate-100 text-slate-700'
                                                }`}>
                                                    {DURUM_LABEL[ilan.durum] || ilan.durum}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-center">
                                                <span className="font-semibold text-slate-700">
                                                    {ilan.teklifler?.length || 0}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link
                                                        to={`/ilanlar/${ilan.id}`}
                                                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-100"
                                                    >
                                                        Görüntüle
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSil(ilan.id)}
                                                        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
                                                    >
                                                        Sil
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}