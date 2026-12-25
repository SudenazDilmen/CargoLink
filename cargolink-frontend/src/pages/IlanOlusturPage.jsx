import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { ilanOlusturAPI } from '../api/ilanlar.api';
import { teklifBelgeTurleriAPI } from '../api/teklifBelgeleri.api';
import Navbar from '../components/Navbar';

const YUK_TURLERI = [
    'Tekstil', 'Elektronik', 'Gıda', 'Makine',
    'İnşaat', 'Kimya', 'Mobilya', 'Diğer',
];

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

const BELGE_ACIKLAMA = {
    cmr: 'Uluslararası taşımalarda taşıma senedi',
    nakliyat_sigortasi: 'Yükün hasar ve kayıp teminatı',
    adr_belgesi: 'Tehlikeli madde taşımacılığı için',
    tasima_sozlesmesi: 'Taşıyıcının imzaladığı sözleşme',
};

export default function IlanOlusturPage() {
    const { register, handleSubmit, formState: { errors } } = useForm();
    const navigate = useNavigate();
    const [hata, setHata] = useState('');
    const [yukleniyor, setYukleniyor] = useState(false);
    const [belgeTurleri, setBelgeTurleri] = useState([]);   // işverenin seçebileceği işe özel belgeler
    const [istenen, setIstenen] = useState([]);              // seçilenler

    useEffect(() => {
        teklifBelgeTurleriAPI().then((r) => setBelgeTurleri(r.data.veri || [])).catch(() => {});
    }, []);

    const belgeSec = (tur) => setIstenen((s) => (s.includes(tur) ? s.filter((x) => x !== tur) : [...s, tur]));

    const onSubmit = async (data) => {
        setHata('');
        setYukleniyor(true);

        try {
            await ilanOlusturAPI({
                baslik: data.baslik,
                aciklama: data.aciklama || '',
                cikis_sehri: data.cikis_sehri,
                varis_sehri: data.varis_sehri,
                yuk_turu: data.yuk_turu,
                tonaj: Number(data.tonaj),
                beklenen_fiyat: data.beklenen_fiyat ? Number(data.beklenen_fiyat) : undefined,
                yukleme_tarihi: data.yukleme_tarihi,
                teslim_tarihi: data.teslim_tarihi,
                acil_mi: data.acil_mi || false,
                esya_ozelligi: data.esya_ozelligi || undefined,
                istenen_belgeler: istenen,
            });

            navigate('/isveren');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'İlan oluşturulamadı.');
        } finally {
            setYukleniyor(false);
        }
    };

    const inputClass = (err) =>
        `w-full px-4 py-3 rounded-xl border-2 outline-none text-sm transition-all bg-slate-50
        ${err ? 'border-red-400' : 'border-slate-200 focus:border-slate-700'}`;

    return (
        <div className="min-h-screen bg-white">
            <Navbar />

            <div className="max-w-2xl mx-auto px-4 py-8">
                <div className="mb-6">
                    <h1 className="font-baloo font-bold text-2xl text-slate-950">
                        Yeni İlan Oluştur
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Yük bilgilerini doldurun, taşıyıcılar teklif versin
                    </p>
                </div>

                {hata && (
                    <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl px-4 py-3 mb-4 text-sm">
                        {hata}
                    </div>
                )}

                <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                İlan Başlığı *
                            </label>
                            <input
                                placeholder="İstanbul - Ankara Tekstil Yükü"
                                className={inputClass(errors.baslik)}
                                {...register('baslik', { required: true })}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label
                                    htmlFor="cikis_sehri"
                                    className="text-sm font-medium text-gray-600 block mb-1.5"
                                >
                                    Çıkış Şehri *
                                </label>
                                <select
                                    id="cikis_sehri"
                                    className={inputClass(errors.cikis_sehri)}
                                    defaultValue=""
                                    {...register('cikis_sehri', { required: true })}
                                >
                                    <option value="" disabled>İl seçin</option>
                                    {ILLER.map((il) => (
                                        <option key={il} value={il}>{il}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="varis_sehri"
                                    className="text-sm font-medium text-gray-600 block mb-1.5"
                                >
                                    Varış Şehri *
                                </label>
                                <select
                                    id="varis_sehri"
                                    className={inputClass(errors.varis_sehri)}
                                    defaultValue=""
                                    {...register('varis_sehri', { required: true })}
                                >
                                    <option value="" disabled>İl seçin</option>
                                    {ILLER.map((il) => (
                                        <option key={il} value={il}>{il}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                    Yük Türü *
                                </label>
                                <select
                                    className={inputClass(errors.yuk_turu)}
                                    {...register('yuk_turu', { required: true })}
                                >
                                    <option value="">Seçin...</option>
                                    {YUK_TURLERI.map((tur) => (
                                        <option key={tur} value={tur}>{tur}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                    Tonaj (ton) *
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    placeholder="12.5"
                                    className={inputClass(errors.tonaj)}
                                    {...register('tonaj', { required: true })}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                    Yükleme Tarihi *
                                </label>
                                <input
                                    type="date"
                                    className={inputClass(errors.yukleme_tarihi)}
                                    {...register('yukleme_tarihi', { required: true })}
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                    Teslim Tarihi *
                                </label>
                                <input
                                    type="date"
                                    className={inputClass(errors.teslim_tarihi)}
                                    {...register('teslim_tarihi', { required: true })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                Beklenen Fiyat ₺ <span className="text-gray-400 font-normal">(opsiyonel)</span>
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                placeholder="15000"
                                className={inputClass(false)}
                                {...register('beklenen_fiyat')}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                Eşya Özelliği <span className="text-gray-400 font-normal">(opsiyonel)</span>
                            </label>
                            <input
                                placeholder="Kırılabilir, soğuk zincir vb."
                                className={inputClass(false)}
                                {...register('esya_ozelligi')}
                            />
                        </div>

                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">
                                Açıklama <span className="text-gray-400 font-normal">(opsiyonel)</span>
                            </label>
                            <textarea
                                rows={3}
                                placeholder="Yük hakkında ek bilgi..."
                                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl text-sm focus:border-slate-700 outline-none resize-none bg-slate-50 transition-all"
                                {...register('aciklama')}
                            />
                        </div>

                        {belgeTurleri.length > 0 && (
                            <div>
                                <p className="text-sm font-medium text-gray-600 mb-1">
                                    Taşıyıcıdan istenen belgeler <span className="text-gray-400 font-normal">(opsiyonel)</span>
                                </p>
                                <p className="text-xs text-gray-400 mb-2">
                                    Seçtiğiniz belgeler, taşıyıcı teklif verirken yüklenir ve teklifle birlikte size gelir.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {belgeTurleri.map((b) => {
                                        const secili = istenen.includes(b.tur);
                                        return (
                                            <button
                                                key={b.tur}
                                                type="button"
                                                aria-pressed={secili}
                                                onClick={() => belgeSec(b.tur)}
                                                className={`flex items-start gap-2 rounded-xl border-2 p-3 text-left transition-colors ${secili ? 'border-slate-900 bg-slate-100' : 'border-gray-200 hover:border-slate-400'}`}
                                            >
                                                <span className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border text-[10px] ${secili ? 'border-slate-900 bg-slate-900 text-white' : 'border-gray-300'}`}>{secili ? '✓' : ''}</span>
                                                <span>
                                                    <span className="block text-sm font-medium text-gray-800">{b.etiket}</span>
                                                    <span className="block text-[11px] text-gray-500">{BELGE_ACIKLAMA[b.tur]}</span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="acil"
                                className="w-4 h-4 accent-slate-950"
                                {...register('acil_mi')}
                            />
                            <label htmlFor="acil" className="text-sm text-gray-600 cursor-pointer">
                                 Acil ilan (öne çıkar)
                            </label>
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => navigate(-1)}
                                className="flex-1 border-2 border-gray-200 hover:border-slate-700 text-gray-600 py-3 rounded-xl text-sm font-medium transition-colors"
                            >
                                İptal
                            </button>
                            <button
                                type="submit"
                                disabled={yukleniyor}
                                className="flex-1 bg-slate-950 hover:bg-slate-800 text-white font-baloo font-bold py-3 rounded-xl transition-colors text-base disabled:opacity-60"
                            >
                                {yukleniyor ? 'Yayınlanıyor...' : 'İlanı Yayınla'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}