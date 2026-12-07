import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
    banaUygunIlanlarAPI, konumGetirAPI, konumGuncelleAPI, sehirlerAPI,
} from '../api/eslestirme.api';

const KAYNAK_ETIKET = {
    devam_eden_is: 'Devam eden işinizin varış şehri (boş dönüş hesabı)',
    arac_konumu: 'Bildirdiğiniz konum',
    son_is: 'Son işinizin varış şehri',
};

const KAC_TANE = 5;

export default function UygunIlanlar() {
    const [ilanlar, setIlanlar] = useState([]);
    const [konum, setKonum] = useState(null);
    const [sehirler, setSehirler] = useState([]);
    const [giris, setGiris] = useState('');
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hepsi, setHepsi] = useState(false);
    const [bilgi, setBilgi] = useState(null);

    const yukle = useCallback(async () => {
        try {
            const [i, k] = await Promise.all([banaUygunIlanlarAPI(), konumGetirAPI()]);
            setIlanlar(i.data.veri || []);
            setKonum(k.data.veri || null);
        } catch (err) {
            console.error('Uygun ilanlar yüklenemedi:', err);
        } finally {
            setYukleniyor(false);
        }
    }, []);

    useEffect(() => {
        yukle();
        sehirlerAPI().then((r) => setSehirler(r.data.veri || [])).catch(() => { });
    }, [yukle]);

    const bildir = (type, text) => {
        setBilgi({ type, text });
        setTimeout(() => setBilgi(null), 3000);
    };

    const handleKonum = async (e) => {
        e.preventDefault();
        if (!giris.trim()) return;
        try {
            const res = await konumGuncelleAPI(giris.trim());
            bildir('success', `Konumunuz ${res.data.veri.sehir} olarak güncellendi.`);
            setGiris('');
            await yukle();
        } catch (err) {
            bildir('error', err.response?.data?.mesaj || 'Konum güncellenemedi.');
        }
    };

    const gorunen = hepsi ? ilanlar : ilanlar.slice(0, KAC_TANE);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-6">
            <div className="p-5 border-b border-gray-50">
                <h2 className="font-baloo font-bold text-lg text-gray-800">🎯 Size Uygun İlanlar</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                    Aracınızın kapasitesi, türü ve konumunuza göre sıralanır. Boş dönüş fırsatları en üstte.
                </p>

                <form onSubmit={handleKonum} className="flex flex-wrap items-center gap-2 mt-3">
                    <span className="text-xs text-gray-500">
                        📍 Konumunuz:{' '}
                        <strong className="text-gray-800">{konum ? konum.sehir : 'bilinmiyor'}</strong>
                        {konum && <span className="text-gray-400"> ({KAYNAK_ETIKET[konum.kaynak]})</span>}
                    </span>
                    <input list="sehir-listesi" value={giris} onChange={(e) => setGiris(e.target.value)}
                        placeholder="Şehir yazın..."
                        className="px-3 py-1.5 border-2 border-gray-100 rounded-lg text-xs focus:border-cargo-300 outline-none bg-cargo-50" />
                    <datalist id="sehir-listesi">
                        {sehirler.map((s) => <option key={s} value={s} />)}
                    </datalist>
                    <button type="submit"
                        className="text-xs bg-cargo-300 hover:bg-cargo-400 text-white px-3 py-1.5 rounded-lg font-medium transition-colors">
                        Konumu Güncelle
                    </button>
                </form>

                {bilgi && (
                    <p className={`text-xs font-medium mt-2 ${bilgi.type === 'success' ? 'text-cargo-600' : 'text-red-500'}`}>
                        {bilgi.text}
                    </p>
                )}
            </div>

            {yukleniyor ? (
                <div className="flex justify-center py-10">
                    <div className="w-7 h-7 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : ilanlar.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-10">
                    Şu an aracınıza uygun aktif ilan yok.
                </p>
            ) : (
                <>
                    <div className="divide-y divide-gray-50">
                        {gorunen.map((o) => (
                            <Link key={o.ilan.id} to={`/ilanlar/${o.ilan.id}`}
                                className="flex items-center justify-between gap-4 p-5 hover:bg-cargo-50/60 transition-colors group">
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center flex-wrap gap-2">
                                        <span className="text-sm font-semibold text-gray-800 group-hover:text-cargo-500 transition-colors">
                                            {o.ilan.baslik}
                                        </span>
                                        {o.bos_donus && (
                                            <span className="text-[11px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                                                🔄 Boş dönüş
                                            </span>
                                        )}
                                        {o.ilan.acil_mi && (
                                            <span className="text-[11px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">🚨 Acil</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-400 mt-0.5">
                                        {o.ilan.cikis_sehri} → {o.ilan.varis_sehri}
                                        {o.mesafe_km > 0 && ` · ≈ ${o.mesafe_km} km`} · {o.ilan.tonaj} ton · {o.ilan.yuk_turu}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-1">{o.sebepler[o.sebepler.length - 1]}</p>
                                </div>
                                <div className="flex items-center gap-4 flex-shrink-0">
                                    {o.ilan.beklenen_fiyat && (
                                        <div className="text-right">
                                            <p className="font-baloo font-bold text-cargo-500">
                                                ₺{Number(o.ilan.beklenen_fiyat).toLocaleString('tr-TR')}
                                            </p>
                                            <p className="text-xs text-gray-400">Bütçe</p>
                                        </div>
                                    )}
                                    <div className="text-center w-14">
                                        <p className={`font-baloo font-bold text-xl leading-none
                      ${o.uyum >= 75 ? 'text-cargo-600' : o.uyum >= 50 ? 'text-yellow-600' : 'text-gray-500'}`}>
                                            %{o.uyum}
                                        </p>
                                        <p className="text-[10px] text-gray-400 mt-1">uyum</p>
                                    </div>
                                    <span className="text-gray-300 group-hover:text-cargo-400 transition-colors">›</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                    {ilanlar.length > KAC_TANE && (
                        <button onClick={() => setHepsi(!hepsi)}
                            className="w-full py-3 text-xs text-cargo-500 hover:bg-cargo-50 font-medium border-t border-gray-50 transition-colors">
                            {hepsi ? 'Daha az göster' : `Tümünü göster (${ilanlar.length})`}
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
