import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import UygunIlanlar from '../components/UygunIlanlar';
import api from '../api/axios';

const DURUM = {
    beklemede: { label: 'Beklemede', style: 'bg-yellow-100 text-yellow-700' },
    kabul_edildi: { label: 'Kabul Edildi', style: 'bg-cargo-100 text-cargo-700' },
    reddedildi: { label: 'Reddedildi', style: 'bg-red-100 text-red-600' },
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

    const stats = [
        { label: 'Toplam', value: teklifler.length, color: 'text-gray-800' },
        { label: 'Beklemede', value: teklifler.filter(t => t.durum === 'beklemede').length, color: 'text-yellow-600' },
        { label: 'Kabul', value: teklifler.filter(t => t.durum === 'kabul_edildi').length, color: 'text-cargo-600' },
        { label: 'Red', value: teklifler.filter(t => t.durum === 'reddedildi').length, color: 'text-red-500' },
    ];

    return (
        <div className="min-h-screen bg-cargo-50">
            <Navbar />
            <div className="max-w-6xl mx-auto px-4 py-8">

                <div className="rounded-2xl p-6 mb-6 shadow-sm text-white"
                    style={{ background: 'linear-gradient(135deg, #adc69b 0%, #6e9057 100%)' }}>
                    <h1 className="font-baloo font-bold text-2xl mb-1">
                        Hoş geldin, {tamAd || kullanici?.email}! 🚛
                    </h1>
                    <p className="text-white/80 text-sm">
                        {teklifler.filter(t => t.durum === 'kabul_edildi').length} kabul edilmiş işiniz var.
                    </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    {stats.map(({ label, value, color }) => (
                        <div key={label} className="bg-white rounded-2xl p-5 text-center border border-gray-100 shadow-sm">
                            <div className={`font-baloo font-bold text-3xl ${color} mb-1`}>{value}</div>
                            <div className="text-xs text-gray-400">{label}</div>
                        </div>
                    ))}
                </div>

                <UygunIlanlar />

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between p-5 border-b border-gray-50">
                        <h2 className="font-baloo font-bold text-lg text-gray-800">Tekliflerim</h2>
                        <Link to="/ilanlar"
                            className="text-sm text-cargo-500 border border-cargo-200 px-4 py-1.5
                rounded-xl hover:bg-cargo-50 font-medium transition-colors">
                            İlanları Gör
                        </Link>
                    </div>

                    {yukleniyor ? (
                        <div className="flex justify-center py-16">
                            <div className="w-8 h-8 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : teklifler.length === 0 ? (
                        <div className="py-16 text-center">
                            <div className="text-4xl mb-3">📋</div>
                            <p className="font-baloo font-bold text-gray-600">Henüz teklif vermediniz</p>
                            <Link to="/ilanlar"
                                className="inline-block mt-3 text-cargo-500 text-sm font-medium hover:underline">
                                İlanları inceleyin →
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-50">
                            {teklifler.map((t) => (
                                <Link key={t.id} to={`/ilanlar/${t.ilan_id}`}
                                    className="flex items-center justify-between p-5 hover:bg-cargo-50/60 transition-colors group">
                                    <div className="flex-1 min-w-0">
                                        <span className="text-sm font-semibold text-gray-800 group-hover:text-cargo-500 transition-colors">
                                            {t.ilan?.baslik || `İlan #${t.ilan_id}`}
                                        </span>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            {t.ilan?.cikis_sehri} → {t.ilan?.varis_sehri}
                                        </p>
                                        {t.mesaj && (
                                            <p className="text-xs text-gray-500 mt-1 italic">"{t.mesaj}"</p>
                                        )}
                                        {t.durum === 'beklemede' && t.ilan?.durum === 'aktif' && (
                                            <p className="text-xs text-cargo-500 mt-1 font-medium">✏️ Güncellemek için tıkla</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-4 flex-shrink-0 ml-4">
                                        <div className="text-right">
                                            <p className="font-baloo font-bold text-cargo-500">
                                                ₺{Number(t.teklif_fiyat).toLocaleString('tr-TR')}
                                            </p>
                                            <p className="text-xs text-gray-400">Teklifim</p>
                                        </div>
                                        <span className={`text-xs px-2.5 py-1.5 rounded-full font-medium
                      ${DURUM[t.durum]?.style || 'bg-gray-100 text-gray-600'}`}>
                                            {DURUM[t.durum]?.label || t.durum}
                                        </span>
                                        <span className="text-gray-300 group-hover:text-cargo-400 transition-colors">›</span>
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