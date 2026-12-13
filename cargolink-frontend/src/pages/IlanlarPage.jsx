import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ilanlarGetirAPI } from '../api/ilanlar.api';
import Navbar from '../components/Navbar';
import IlanKarti from '../components/IlanKarti';

const YUK_TURLERI = ['Tekstil', 'Elektronik', 'Gıda', 'Makine', 'İnşaat', 'Kimya', 'Mobilya', 'Diğer'];
const ILLER = [
    'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya',
    'Ankara', 'Antalya', 'Ardahan', 'Artvin', 'Aydın', 'Balıkesir',
    'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu',
    'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli',
    'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum',
    'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay',
    'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş', 'Karabük',
    'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli',
    'Kırşehir', 'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya',
    'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde',
    'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop',
    'Sivas', 'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon',
    'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak',
];
const sehirAramaMetni = (metin) =>
    metin.trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');

const ilOnerileri = (metin) =>
    ILLER.filter((il) => sehirAramaMetni(il).startsWith(sehirAramaMetni(metin)));
const filtreAlanSinifi = 'w-full px-3 py-2.5 border-2 border-slate-300 rounded-xl text-sm focus:border-slate-300 outline-none bg-white transition-colors';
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
        const c = sehirAramaMetni(i.cikis_sehri ?? '').includes(sehirAramaMetni(arama.cikis));
        const v = sehirAramaMetni(i.varis_sehri ?? '').includes(sehirAramaMetni(arama.varis));
        const y = yukTuru ? i.yuk_turu === yukTuru : true;
        return c && v && y;
    });

    const formatIlan = (ilan) => ({
        ...ilan,
        isveren: ilan.isveren
            ? { ...ilan.isveren, ad_soyad: `${ilan.isveren.ad} ${ilan.isveren.soyad}` }
            : null,
        _count: { teklifler: ilan.teklifler?.length || 0 },
    });

const filtreleriTemizle = () => {
    setArama({ cikis: '', varis: '' });
    setYukTuru('');
};

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <div className="max-w-7xl mx-auto px-4 py-8">

                <div className="flex items-end justify-between mb-6 ">
                    <div>
                        <h1 className="font-baloo font-bold text-2xl text-slate-950">Yük İlanları</h1>
                        <p className="text-sm text-slate-600 mt-0.5">
                            {yukleniyor ? 'Yükleniyor...' : `${filtreliIlanlar.length} ilan listeleniyor`}
                        </p>
                    </div>
                    {kullanici?.rol === 'isveren' && (
                        <Link to="/ilanlar/olustur"
                            className="bg-slate-950 hover:bg-slate-700 hover:shadow-md text-white px-5 py-2.5
                rounded-xl font-semibold text-sm transition-colors font-baloo">
                             İlan Oluştur
                        </Link>
                    )}
                </div>

                {/* Filtre */}
                <div className="bg-white border border-gray-100 rounded-2xl p-4 mb-6 shadow-sm">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-slate-600 mb-1 block">Çıkış Şehri</label>
                            <input placeholder="İstanbul..."
                                className={filtreAlanSinifi}
                                value={arama.cikis}
                                onChange={(e) => setArama((p) => ({ ...p, cikis: e.target.value }))}
                                list="cikis-sehirleri"/>
                                <datalist id="cikis-sehirleri">
                                {ilOnerileri(arama.cikis).map((il) => (
                                    <option key={il} value={il} />
                                ))}
                            </datalist>
                        </div>
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-slate-600 mb-1 block">Varış Şehri</label>
                            <input placeholder="Ankara..."
                                className={filtreAlanSinifi}
                                value={arama.varis}
                                onChange={(e) => setArama((p) => ({ ...p, varis: e.target.value }))}
                                list="varis-sehirleri"/>
                                <datalist id="varis-sehirleri">
                                {ilOnerileri(arama.varis).map((il) => (
                                    <option key={il} value={il} />
                                ))}
                            </datalist>
                        </div>
                        <div className="flex-1 min-w-36">
                            <label className="text-xs font-medium text-slate-600 mb-1 block">Yük Türü</label>
                            <select
                                className={filtreAlanSinifi}
                                value={yukTuru}
                                onChange={(e) => setYukTuru(e.target.value)}>
                                <option value="">Tümü</option>
                                {YUK_TURLERI.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <button
                            onClick={filtreleriTemizle}
                            className="px-4 py-2.5 border-2 border-gray-200 text-slate-600 rounded-xl text-sm
                hover:border-slate-300 hover:text-slate-500 transition-colors">
                            Temizle
                        </button>
                    </div>
                </div>

                {/* İçerik */}
                {yukleniyor ? (
                    <div className="flex justify-center py-24">
                        <div className="w-10 h-10 border-4 border-slate-600 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : hata ? (
                    <div className="text-center py-20 text-red-500">{hata}</div>
                ) : filtreliIlanlar.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mb-4 text-2xl">🔍</div>
                        <h3 className="font-baloo font-bold text-lg text-gray-700">
                            {ilanlar.length === 0
                            ? 'Henüz yük ilanı yok'
                            : 'Filtrelere uygun ilan bulunamadı'}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">
                            {ilanlar.length === 0
                            ? 'Yeni yük ilanları yayınlandığında burada görünecek.'
                            : 'Güzergâhı veya yük türünü değiştirerek tekrar dene.'}
                        </p>
                        {Boolean(arama.cikis || arama.varis || yukTuru) && (
                            <button
                                type="button"
                                onClick={filtreleriTemizle}
                                className="mt-4 rounded-lg bg-slate-950 hover:bg-slate-700 hover:shadow-md px-4 py-2 text-sm font-semibold text-white"
                            >
                                Filtreleri temizle
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filtreliIlanlar.map((ilan) => (
                            <IlanKarti key={ilan.id} ilan={formatIlan(ilan)} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}