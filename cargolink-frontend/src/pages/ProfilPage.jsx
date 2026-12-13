import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../hooks/useAuth';
import Navbar from '../components/Navbar';

export default function ProfilPage() {
    const { kullanici } = useAuth();
    const [basari, setBasari] = useState(false);
    const { register, handleSubmit, reset } = useForm();

    useEffect(() => {
        if (kullanici) {
            reset({
                ad_soyad: kullanici.ad_soyad,
                telefon: kullanici.telefon || '',
            });
        }
    }, [kullanici, reset]);

    const onSubmit = (data) => {
        console.log('Güncellendi:', data);
        setBasari(true);
        setTimeout(() => setBasari(false), 3000);
    };

    if (!kullanici) return null;

    const inputClass =
        'w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none transition-colors focus:border-slate-700 focus:ring-2 focus:ring-slate-200';

    const isverenMi = kullanici.rol === 'isveren';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />

            <div className="mx-auto max-w-2xl px-4 py-8">
                <h1 className="mb-6 font-baloo text-2xl font-bold text-slate-950">
                    Profilim
                </h1>

                <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-6 flex items-center gap-5">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-950">
                            <span className="font-baloo text-2xl font-bold text-white">
                                {kullanici.ad_soyad?.[0]?.toUpperCase()}
                            </span>
                        </div>

                        <div className="min-w-0">
                            <h2 className="font-baloo text-xl font-bold text-slate-950">
                                {kullanici.ad_soyad}
                            </h2>
                            <p className="break-words text-sm text-slate-600">
                                {kullanici.email}
                            </p>
                            <span
                                className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                                    isverenMi
                                        ? 'bg-slate-100 text-slate-900'
                                        : 'bg-blue-50 text-blue-900'
                                }`}
                            >
                                {isverenMi ? '🏢 İşveren' : '🚛 Taşıyıcı'}
                            </span>
                        </div>
                    </div>

                    {basari && (
                        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-900">
                            ✅ Profil başarıyla güncellendi.
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div>
                            <label
                                htmlFor="ad_soyad"
                                className="mb-1.5 block text-sm font-medium text-slate-700"
                            >
                                Ad Soyad
                            </label>
                            <input
                                id="ad_soyad"
                                className={inputClass}
                                {...register('ad_soyad', { required: true })}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="telefon"
                                className="mb-1.5 block text-sm font-medium text-slate-700"
                            >
                                Telefon
                            </label>
                            <input
                                id="telefon"
                                placeholder="05XX XXX XXXX"
                                className={inputClass}
                                {...register('telefon')}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="email"
                                className="mb-1.5 block text-sm font-medium text-slate-700"
                            >
                                E-posta
                            </label>
                            <input
                                id="email"
                                disabled
                                value={kullanici.email}
                                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-600"
                            />
                            <p className="mt-1 text-xs text-slate-500">
                                E-posta değiştirilemez
                            </p>
                        </div>

                        <button
                            type="submit"
                            className="rounded-xl bg-slate-950 px-6 py-2.5 font-baloo font-bold text-white transition-colors hover:bg-slate-800"
                        >
                            Kaydet
                        </button>
                    </form>
                </div>

                {kullanici.rol === 'tasiyici' && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h3 className="mb-4 font-baloo text-base font-bold text-slate-950">
                            🚛 Araç Bilgileri
                        </h3>

                        <div className="grid grid-cols-3 gap-4">
                            {[
                                { label: 'Araç Tipi', value: 'TIR' },
                                { label: 'Kapasite', value: '25 ton' },
                                { label: 'Plaka', value: '42 ABC 123' },
                            ].map(({ label, value }) => (
                                <div
                                    key={label}
                                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center"
                                >
                                    <p className="mb-1 text-xs text-slate-600">{label}</p>
                                    <p className="text-sm font-semibold text-slate-950">{value}</p>
                                </div>
                            ))}
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                            <span className="text-xs text-slate-600">Onay durumu:</span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-900">
                                ✅ Onaylı
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}