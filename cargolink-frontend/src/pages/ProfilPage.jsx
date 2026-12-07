import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../hooks/useAuth';
import Navbar from '../components/Navbar';

export default function ProfilPage() {
    const { kullanici } = useAuth();
    const [basari, setBasari] = useState(false);
    const { register, handleSubmit, reset } = useForm();

    useEffect(() => {
        if (kullanici) reset({ ad_soyad: kullanici.ad_soyad, telefon: kullanici.telefon || '' });
    }, [kullanici, reset]);

    const onSubmit = (data) => {
        console.log('Güncellendi:', data);
        setBasari(true);
        setTimeout(() => setBasari(false), 3000);
    };

    if (!kullanici) return null;

    const inputClass = "w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm focus:border-cargo-300 outline-none bg-cargo-50 transition-all";

    return (
        <div className="min-h-screen bg-cargo-50">
            <Navbar />
            <div className="max-w-2xl mx-auto px-4 py-8">

                <h1 className="font-baloo font-bold text-2xl text-gray-800 mb-6">Profilim</h1>

                {/* Profil header */}
                <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-5 shadow-sm">
                    <div className="flex items-center gap-5 mb-6">
                        <div className="w-16 h-16 bg-cargo-300 rounded-2xl flex items-center justify-center shadow-md">
                            <span className="text-white font-baloo font-bold text-2xl">
                                {kullanici.ad_soyad?.[0]?.toUpperCase()}
                            </span>
                        </div>
                        <div>
                            <h2 className="font-baloo font-bold text-xl text-gray-900">{kullanici.ad_soyad}</h2>
                            <p className="text-sm text-gray-500">{kullanici.email}</p>
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium mt-1 inline-block
                ${kullanici.rol === 'isveren' ? 'bg-cargo-100 text-cargo-700' : 'bg-blue-100 text-blue-700'}`}>
                                {kullanici.rol === 'isveren' ? '🏢 İşveren' : '🚛 Taşıyıcı'}
                            </span>
                        </div>
                    </div>

                    {basari && (
                        <div className="bg-cargo-50 border border-cargo-200 text-cargo-700 rounded-xl px-4 py-2.5 mb-4 text-sm font-medium">
                            ✅ Profil başarıyla güncellendi.
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">Ad Soyad</label>
                            <input className={inputClass} {...register('ad_soyad', { required: true })} />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">Telefon</label>
                            <input placeholder="05XX XXX XXXX" className={inputClass} {...register('telefon')} />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-gray-600 block mb-1.5">E-posta</label>
                            <input disabled value={kullanici.email}
                                className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm bg-gray-50 text-gray-400 cursor-not-allowed" />
                            <p className="text-xs text-gray-400 mt-1">E-posta değiştirilemez</p>
                        </div>
                        <button type="submit"
                            className="bg-cargo-300 hover:bg-cargo-400 text-white font-baloo font-bold
                px-6 py-2.5 rounded-xl transition-colors">
                            Kaydet
                        </button>
                    </form>
                </div>

                {/* Taşıyıcı araç bilgileri */}
                {kullanici.rol === 'tasiyici' && (
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <h3 className="font-baloo font-bold text-base text-gray-800 mb-4">🚛 Araç Bilgileri</h3>
                        <div className="grid grid-cols-3 gap-4">
                            {[
                                { label: 'Araç Tipi', value: 'TIR' },
                                { label: 'Kapasite', value: '25 ton' },
                                { label: 'Plaka', value: '42 ABC 123' },
                            ].map(({ label, value }) => (
                                <div key={label} className="bg-cargo-50 rounded-xl p-4 text-center border border-cargo-100">
                                    <p className="text-xs text-cargo-400 mb-1">{label}</p>
                                    <p className="text-sm font-semibold text-gray-800">{value}</p>
                                </div>
                            ))}
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                            <span className="text-xs text-gray-500">Onay durumu:</span>
                            <span className="text-xs bg-cargo-100 text-cargo-700 px-2.5 py-1 rounded-full font-medium">
                                ✅ Onaylı
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}