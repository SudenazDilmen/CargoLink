import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ilanlarGetirAPI } from '../api/ilanlar.api';
import Navbar from '../components/Navbar';
import IlanKarti from '../components/IlanKarti';

const YUK_TURLERI = ['Tekstil', 'Elektronik', 'Gıda', 'Makine', 'İnşaat', 'Kimya', 'Mobilya', 'Diğer'];

export default function IlanlarPage() {
    const { kullanici } = useAuth();
    const [ilanlar, setIlanlar] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hata, setHata] = useState('');
    const [arama, setArama] = useState({ cikis: '', varis: '' });
    const [yukTuru, setYukTuru] = useState('');

    useEffect(() => {
        const getIlanlar = async () => {
            try {
                const res = await ilanlarGetirAPI();
                // Backend: { basarili, mesaj, veri: [...] }
                setIlanlar(res.data.veri || []);
            } catch (err) {
                setHata('İlanlar yüklenirken hata oluştu.');
                console.error(err);
            } finally {
                setYukleniyor(false);
            }
        };
        getIlanlar();
    }, []);

    const filtreliIlanlar = ilanlar.filter((i) => {
        const c = i.cikis_sehri?.toLowerCase().includes(arama.cikis.toLowerCase());
        const v = i.varis_sehri?.toLowerCase().includes(arama.varis.toLowerCase());
        const y = yukTuru ? i.yuk_turu === yukTuru : true;
        return c && v && y;
    });

    // Backend'den gelen ilanı IlanKarti'nın beklediği formata çevir
    const formatIlan = (ilan) => ({
        ...ilan,
        // Backend isveren: { id, ad, soyad } → frontend ad_soyad bekliyor
        isveren: ilan.isveren
            ? { ...ilan.isveren, ad_soyad: `${ilan.isveren.ad} ${ilan.isveren.soyad}` }
            : null,
        _count: { teklifler: ilan.teklifler?.length || 0 },
    });

    return (
        <div className="min-h-screen bg-cargo-50">
            <Navbar />
            <div className="max-w-7xl mx-auto px-4 py-8">

                <div className="flex items-end justify-between mb-6">
                    <div>
                        <h1 className="font-baloo font-bold text-2xl text-gray-800">Yük İlanları</h1>
                        <p className="text-sm text-gray-500 mt-0.5">
                            {yukleniyor ? 'Yükleniyor...' : `${filtreliIlanlar.length} ilan listeleniyor`}
                        </p>
                    </div>
                    {kullanici?.rol === 'isveren' && (
                        <Link to="/ilanlar/olustur"
                            className="bg-cargo-300 hover:bg-cargo-400 text-white px-5 py-2.5
                rounded-xl font-semibold text-sm transition-colors font-baloo">
                            + İlan Oluştur
                        </Link>
                    )}
                </div>

                {/* Filtre */}
                <div className="bg-white border border-gray-100 rounded-2xl p-4 mb-6 shadow-sm">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-gray-500 mb-1 block">Çıkış Şehri</label>
                            <input placeholder="İstanbul..."
                                className="w-full px-3 py-2.5 border-2 border-gray-100 rounded-xl text-sm
                  focus:border-cargo-300 outline-none bg-cargo-50 transition-colors"
                                value={arama.cikis}
                                onChange={(e) => setArama((p) => ({ ...p, cikis: e.target.value }))} />
                        </div>
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-gray-500 mb-1 block">Varış Şehri</label>
                            <input placeholder="Ankara..."
                                className="w-full px-3 py-2.5 border-2 border-gray-100 rounded-xl text-sm
                  focus:border-cargo-300 outline-none bg-cargo-50 transition-colors"
                                value={arama.varis}
                                onChange={(e) => setArama((p) => ({ ...p, varis: e.target.value }))} />
                        </div>
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-gray-500 mb-1 block">Yük Türü</label>
                            <select
                                className="w-full px-3 py-2.5 border-2 border-gray-100 rounded-xl text-sm
                  focus:border-cargo-300 outline-none bg-cargo-50 transition-colors"
                                value={yukTuru}
                                onChange={(e) => setYukTuru(e.target.value)}>
                                <option value="">Tümü</option>
                                {YUK_TURLERI.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <button
                            onClick={() => { setArama({ cikis: '', varis: '' }); setYukTuru(''); }}
                            className="px-4 py-2.5 border-2 border-gray-200 text-gray-500 rounded-xl text-sm
                hover:border-cargo-300 hover:text-cargo-500 transition-colors">
                            Temizle
                        </button>
                    </div>
                </div>

                {/* İçerik */}
                {yukleniyor ? (
                    <div className="flex justify-center py-24">
                        <div className="w-10 h-10 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : hata ? (
                    <div className="text-center py-20 text-red-500">{hata}</div>
                ) : filtreliIlanlar.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="w-16 h-16 bg-cargo-100 rounded-full flex items-center justify-center mb-4 text-2xl">🔍</div>
                        <h3 className="font-baloo font-bold text-lg text-gray-700">İlan bulunamadı</h3>
                        <p className="text-sm text-gray-400 mt-1">Farklı filtreler deneyin</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filtreliIlanlar.map((ilan) => (
                            <IlanKarti key={ilan.id} ilan={formatIlan(ilan)} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}