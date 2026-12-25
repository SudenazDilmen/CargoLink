import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import UygunIlanlar from '../components/UygunIlanlar';
import CanliHarita from '../components/CanliHarita';
import api from '../api/axios';

const DURUM = {
    beklemede: { label: 'Beklemede', style: 'bg-amber-50 text-amber-800' },
    kabul_edildi: { label: 'Kabul Edildi', style: 'bg-blue-50 text-slate-950' },
    reddedildi: { label: 'Reddedildi', style: 'bg-red-50 text-red-700' },
};

export default function TasiyiciDashboard() {
    const { kullanici } = useAuth();
    const [teklifler, setTeklifler] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);

    const tamAd = kullanici
        ? `${kullanici.ad || ''} ${kullanici.soyad || ''}`.trim()
        : '';

    useEffect(() => {
        const getTeklifler = async () => {
            try {
                const res = await api.get('/teklifler/benim');
                setTeklifler(res.data.veri || []);
            } catch (err) {
                console.error('Teklifler yüklenemedi:', err);
                setTeklifler([]);
            } finally {
                setYukleniyor(false);
            }
        };

        getTeklifler();
    }, []);

    // Bireysel taşıyıcı aynı anda tek iş yürütür: kabul edilmiş ve henüz tamamlanmamış (eşleşme) iş "Aktif İş"tir
    const bireysel = kullanici?.hesap_turu === 'bireysel_tasiyici';
    const aktifIs = bireysel ? teklifler.find((t) => t.durum === 'kabul_edildi' && t.ilan?.durum === 'eslesme') : null;

    const kabulSayisi = teklifler.filter((t) => t.durum === 'kabul_edildi').length;

    const stats = [
        {
            label: 'Toplam',
            value: teklifler.length,
            color: 'text-slate-950',
        },
        {
            label: 'Beklemede',
            value: teklifler.filter((t) => t.durum === 'beklemede').length,
            color: 'text-amber-800',
        },
        {
            label: 'Kabul',
            value: kabulSayisi,
            color: 'text-slate-950',
        },
        {
            label: 'Red',
            value: teklifler.filter((t) => t.durum === 'reddedildi').length,
            color: 'text-red-700',
        },
    ];

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />

            <div className="mx-auto max-w-6xl px-4 py-8">
                <div className="mb-6 rounded-2xl bg-gradient-to-r from-slate-950 to-slate-900 p-6 text-white shadow-sm">
                    <h1 className="mb-1 font-baloo text-2xl font-bold">
                        Hoş geldin, {tamAd || kullanici?.email}!{kullanici?.sirket?.tur === 'kurumsal' && <span className="block text-sm font-normal text-slate-500">{kullanici.sirket.unvan}</span>}
                    </h1>
                    <p className="text-sm text-slate-200">
                        {kabulSayisi} kabul edilmiş işiniz var.
                    </p>
                </div>

                <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 ">
                    {stats.map(({ label, value, color }) => (
                        <div
                            key={label}
                            className="rounded-2xl border border-slate-200 bg-[#343A40] p-5 text-center shadow-sm"
                        >
                            <div className={`mb-1 font-baloo text-3xl font-bold text-white`}>
                                {value}
                            </div>
                            <div className="text-xs text-[#F28C28]">{label}</div>
                        </div>
                    ))}
                </div>

                {bireysel && (
                    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="mb-1 font-baloo text-lg font-bold text-slate-950">🚛 Aktif İş</h2>
                        {yukleniyor ? null : aktifIs ? (
                            <>
                                <p className="text-sm font-semibold text-slate-900">
                                    <Link to={`/ilanlar/${aktifIs.ilan_id}`} className="underline">{aktifIs.ilan?.baslik}</Link>
                                </p>
                                <p className="mb-3 text-xs text-slate-600">{aktifIs.ilan?.cikis_sehri} → {aktifIs.ilan?.varis_sehri}</p>
                                <CanliHarita ilanId={aktifIs.ilan_id} rol="tasiyici" />
                            </>
                        ) : (
                            <p className="text-sm text-slate-500">Şu an yürüttüğünüz bir iş yok. Teklifiniz kabul edilince iş burada görünür; yüklendi, yolda gibi aşamaları buradan ilerletirsiniz.</p>
                        )}
                    </section>
                )}

                <UygunIlanlar />

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-200 p-5">
                        <h2 className="font-baloo text-lg font-bold text-slate-950">
                            Tekliflerim
                        </h2>

                        <Link
                            to="/ilanlar"
                            className="rounded-xl border border-slate-300 px-4 py-1.5 text-sm font-medium text-slate-950 transition-colors hover:bg-slate-100"
                        >
                            İlanları Gör
                        </Link>
                    </div>

                    {yukleniyor ? (
                        <div className="flex justify-center py-16">
                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-800 border-t-transparent" />
                        </div>
                    ) : teklifler.length === 0 ? (
                        <div className="py-16 text-center">
                            <div className="mb-3 text-4xl">📋</div>
                            <p className="font-baloo font-bold text-slate-700">
                                Henüz teklif vermediniz
                            </p>
                            <Link
                                to="/ilanlar"
                                className="mt-3 inline-block text-sm font-medium text-slate-950 hover:underline"
                            >
                                İlanları inceleyin →
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {teklifler.map((t) => (
                                <Link
                                    key={t.id}
                                    to={`/ilanlar/${t.ilan_id}`}
                                    className="group flex items-center justify-between p-5 transition-colors hover:bg-slate-50"
                                >
                                    <div className="min-w-0 flex-1">
                                        <span className="text-sm font-semibold text-slate-950 transition-colors group-hover:text-slate-700">
                                            {t.ilan?.baslik || `İlan #${t.ilan_id}`}
                                        </span>

                                        <p className="mt-0.5 text-xs text-slate-600">
                                            {t.ilan?.cikis_sehri} → {t.ilan?.varis_sehri}
                                        </p>

                                        {t.mesaj && (
                                            <p className="mt-1 text-xs italic text-slate-600">
                                                "{t.mesaj}"
                                            </p>
                                        )}

                                        {t.durum === 'beklemede' && t.ilan?.durum === 'aktif' && (
                                            <p className="mt-1 text-xs font-medium text-slate-700">
                                                ✏️ Güncellemek için tıkla
                                            </p>
                                        )}
                                    </div>

                                    <div className="ml-4 flex flex-shrink-0 items-center gap-4">
                                        <div className="text-right">
                                            <p className="font-baloo font-bold text-slate-950">
                                                ₺{Number(t.teklif_fiyat).toLocaleString('tr-TR')}
                                            </p>
                                            <p className="text-xs text-slate-600">Teklifim</p>
                                        </div>

                                        <span className={`rounded-full px-2.5 py-1.5 text-xs font-medium ${DURUM[t.durum]?.style || 'bg-slate-100 text-slate-700'
                                            }`}>
                                            {DURUM[t.durum]?.label || t.durum}
                                        </span>

                                        <span className="text-slate-400 transition-colors group-hover:text-slate-800">
                                            ›
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}