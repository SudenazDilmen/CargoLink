import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { benimIlanlarimAPI, ilanSilAPI } from '../api/ilanlar.api';
import Navbar from '../components/Navbar';

const DURUM_STYLE = {
    aktif: 'bg-cargo-100 text-cargo-700',
    eslesme: 'bg-blue-100 text-blue-700',
    tamamlandi: 'bg-purple-100 text-purple-700',
    iptal: 'bg-red-100 text-red-600',
};

export default function IsverenDashboard() {
    const { kullanici } = useAuth();
    const [ilanlar, setIlanlar] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);

    const tamAd = kullanici
        ? `${kullanici.ad || ''} ${kullanici.soyad || ''}`.trim()
        : '';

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
        if (!confirm('Bu ilanı silmek istediğinize emin misiniz?')) return;
        try {
            await ilanSilAPI(id);
            setIlanlar((prev) => prev.filter((i) => i.id !== id));
        } catch (err) {
            alert('İlan silinemedi.');
        }
    };

    const stats = [
        { label: 'Toplam', value: ilanlar.length, color: 'text-gray-800' },
        { label: 'Aktif', value: ilanlar.filter(i => i.durum === 'aktif').length, color: 'text-cargo-600' },
        { label: 'Eşleşti', value: ilanlar.filter(i => i.durum === 'eslesme').length, color: 'text-blue-600' },
        { label: 'Tamamlandı', value: ilanlar.filter(i => i.durum === 'tamamlandi').length, color: 'text-purple-600' },
    ];

    return (
        <div className="min-h-screen bg-cargo-50">
            <Navbar />
            <div className="max-w-6xl mx-auto px-4 py-8">

                <div className="rounded-2xl p-6 mb-6 shadow-sm text-white"
                    style={{ background: 'linear-gradient(135deg, #adc69b 0%, #6e9057 100%)' }}>
                    <h1 className="font-baloo font-bold text-2xl mb-1">
                        Hoş geldin, {tamAd || kullanici?.email}! 👋
                    </h1>
                    <p className="text-white/80 text-sm">
                        İşveren panelinizde {ilanlar.length} ilan bulunuyor.
                    </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    {stats.map(({ label, value, color }) => (
                        <div key={label} className="bg-white rounded-2xl p-5 text-center border border-gray-100 shadow-sm">
                            <div className={`font-baloo font-bold text-3xl ${color} mb-1`}>{value}</div>
                            <div className="text-xs text-gray-500">{label}</div>
                        </div>
                    ))}
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between p-5 border-b border-gray-50">
                        <h2 className="font-baloo font-bold text-lg text-gray-800">İlanlarım</h2>
                        <Link to="/ilanlar/olustur"
                            className="bg-cargo-300 hover:bg-cargo-400 text-white px-4 py-2
                rounded-xl text-sm font-semibold transition-colors">
                            + Yeni İlan
                        </Link>
                    </div>

                    {yukleniyor ? (
                        <div className="flex justify-center py-16">
                            <div className="w-8 h-8 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : ilanlar.length === 0 ? (
                        <div className="py-16 text-center">
                            <div className="text-4xl mb-3">📋</div>
                            <p className="font-baloo font-bold text-gray-600">Henüz ilan açmadınız</p>
                            <Link to="/ilanlar/olustur"
                                className="inline-block mt-3 text-cargo-500 text-sm font-medium hover:underline">
                                İlk ilanınızı oluşturun →
                            </Link>
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-cargo-50">
                                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Başlık</th>
                                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">Güzergah</th>
                                    <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500">Durum</th>
                                    <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500">Teklif</th>
                                    <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">İşlem</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ilanlar.map((ilan) => (
                                    <tr key={ilan.id} className="border-t border-gray-50 hover:bg-cargo-50/50 transition-colors">
                                        <td className="px-5 py-4">
                                            <Link to={`/ilanlar/${ilan.id}`}
                                                className="font-semibold text-gray-800 hover:text-cargo-500 transition-colors">
                                                {ilan.baslik}
                                            </Link>
                                            <p className="text-xs text-gray-400 mt-0.5">{ilan.yuk_turu} · {ilan.tonaj}t</p>
                                        </td>
                                        <td className="px-5 py-4 text-gray-500 text-xs">
                                            {ilan.cikis_sehri} → {ilan.varis_sehri}
                                        </td>
                                        <td className="px-5 py-4 text-center">
                                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium
                        ${DURUM_STYLE[ilan.durum] || 'bg-gray-100 text-gray-600'}`}>
                                                {ilan.durum}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-center">
                                            <span className="font-semibold text-gray-700">
                                                {ilan.teklifler?.length || 0}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                <Link to={`/ilanlar/${ilan.id}`}
                                                    className="text-xs text-cargo-500 font-medium px-3 py-1.5
                            border border-cargo-200 rounded-lg hover:bg-cargo-50 transition-colors">
                                                    Görüntüle
                                                </Link>
                                                <button onClick={() => handleSil(ilan.id)}
                                                    className="text-xs text-red-500 font-medium px-3 py-1.5
                            border border-red-200 rounded-lg hover:bg-red-50 transition-colors">
                                                    Sil
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}