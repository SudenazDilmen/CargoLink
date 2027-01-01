import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { loginAPI } from '../api/auth.api';
import { useState } from 'react';

export default function GirisPage() {
    const { register, handleSubmit, formState: { errors } } = useForm();
    const { girisYap } = useAuth();
    const navigate = useNavigate();
    const [bekliyor, setBekliyor] = useState(false);
    const [hata, setHata] = useState('');
    const [yukleniyor, setYukleniyor] = useState(false);

    const onSubmit = async (data) => {
        setHata('');
        setYukleniyor(true);
        try {
            const res = await loginAPI({ email: data.email, sifre: data.sifre });
            // Backend: { basarili, mesaj, veri: { kullanici, token } }
            const { kullanici, token } = res.data.veri;
            girisYap(token, kullanici);
            kullanici.rol === 'isveren' ? navigate('/isveren') : navigate('/tasiyici');
        } catch (err) {
            setBekliyor(err.response?.status===403);
            setHata(err.response?.data?.mesaj || 'Giriş başarısız. Tekrar deneyin.');
        } finally {
            setYukleniyor(false);
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden">
            {/* SOL PANEL */}
            <div className="relative flex flex-col justify-center w-full md:w-2/5 bg-white px-12 py-10">
                <div className="absolute top-6 left-8 flex items-center gap-2">
                    <Link to="/" className="absolute top-6 left-8 flex items-center gap-2">
                        <div className="w-8 h-8 bg-cargo-300 rounded-lg flex items-center justify-center">
                            <span className="text-white font-bold text-xs">CL</span>
                        </div>
                        <span className="text-cargo-400 font-baloo font-bold text-2xl">CargoLink</span>
                    </Link>
                </div>

                <p className="font-baloo text-gray-400 italic text-base mb-1">Yola bizimle çıkın</p>
                <h2 className="font-baloo font-bold text-2xl text-cargo-300 mb-6">CargoLink'e Giriş Yap</h2>

                {hata && (
                    <div role="alert" className={"max-h-36 overflow-auto text-sm rounded-xl px-4 py-3 mb-4 "+(bekliyor?"bg-amber-50 text-amber-950":"bg-red-50 text-red-700")}>
                        {hata}
                        {bekliyor && <Link className="mt-2 block underline" to="/kayit">Taşıyıcı başvurusunu güncelle</Link>}
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
                    <input
                        type="email"
                        placeholder="E-posta"
                        className={`w-full px-4 py-3 rounded-xl border-2 outline-none text-sm transition-all
              ${errors.email ? 'border-red-400 bg-red-50' : 'border-gray-200 focus:border-cargo-300'}`}
                        {...register('email', { required: true })}
                    />
                    <input
                        type="password"
                        placeholder="Şifre"
                        className={`w-full px-4 py-3 rounded-xl border-2 outline-none text-sm transition-all
              ${errors.sifre ? 'border-red-400 bg-red-50' : 'border-gray-200 focus:border-cargo-300'}`}
                        {...register('sifre', { required: true })}
                    />
                    <button
                        type="submit"
                        disabled={yukleniyor}
                        className="w-full bg-cargo-300 hover:bg-cargo-400 text-white font-baloo font-bold
              text-lg py-3 rounded-xl transition-all duration-200 disabled:opacity-60 mt-1">
                        {yukleniyor ? 'Giriş yapılıyor...' : 'Giriş Yap'}
                    </button>
                </form>

                <div className="flex items-center gap-3 my-5">
                    <div className="flex-1 h-px bg-gray-200" />
                    <span className="text-xs text-gray-400">Veya şununla giriş yap</span>
                    <div className="flex-1 h-px bg-gray-200" />
                </div>

                <div className="flex justify-center gap-4 mb-6">
                    {['G', '📱', 'f'].map((btn, i) => (
                        <button key={i}
                            onClick={() => alert('Bu özellik yakında!')}
                            className="w-12 h-12 rounded-full bg-white border border-gray-200
                flex items-center justify-center font-bold text-lg hover:shadow-md transition-all">
                            {btn}
                        </button>
                    ))}
                </div>

                <div className="text-center mb-4">
                    <button onClick={() => alert('Şifremi unuttum özelliği yakında!')}
                        className="text-sm text-gray-400 hover:text-cargo-400 transition-colors">
                        Şifremi Unuttum
                    </button>
                </div>

                <div className="absolute bottom-6 left-0 right-0 text-center">
                    <span className="text-sm text-gray-400">Üye değil misiniz? </span>
                    <Link to="/kayit" className="text-cargo-400 font-semibold text-sm hover:underline">
                        Kayıt Ol
                    </Link>
                </div>
            </div>

            {/* SAĞ PANEL */}
            <div className="hidden md:block flex-1 relative overflow-y-auto overflow-x-hidden"
                style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 50%, #020617 100%)' }}>
                <div className="absolute top-[-80px] right-[-80px] w-80 h-80 bg-white/10 rounded-full" />
                <div className="absolute bottom-[-60px] left-[-60px] w-64 h-64 bg-white/10 rounded-full" />
                <section className="min-h-full flex flex-col justify-between relative">
                    <video src=
                        "/cargolink-hero.mp4"
                        autoPlay
                        muted
                        loop
                        className="absolute inset-0 z-0 h-full w-full object-cover"
                        />
                <div className="relative z-10 pt-16 px-12">
                    <h3 className="font-baloo text-white/80 text-xl font-medium">Yüklerinizi güvenle taşıyacak</h3>
                    <h2 className="font-baloo text-white text-4xl font-bold mt-1">"TIRLARI BULUN"</h2>
                </div>

                <div className="relative z-10 px-12 pb-16 grid grid-cols-2 gap-4">
                    {[
                        { icon: '🤝', title: 'Hızlı Eşleşme', desc: 'Saniyeler içinde taşıyıcı bulun' },
                        { icon: '🛡️', title: 'Güvenli Taşıma', desc: 'Sigortalı ve onaylı taşıyıcılar' },
                        { icon: '💰', title: 'Şeffaf Fiyat', desc: 'Gizli ücret yok, net fiyatlar' },
                        { icon: '🌐', title: 'Geniş Ağ', desc: 'Türkiye geneli teslimat ağı' },
                    ].map((item) => (
                        <div key={item.title}
                            className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 border border-white/20">
                            <div className="text-2xl mb-2">{item.icon}</div>
                            <p className="text-white font-semibold text-sm font-baloo">{item.title}</p>
                            <p className="text-white/70 text-xs mt-0.5">{item.desc}</p>
                        </div>
                    ))}
                </div>
                </section>
                <section className="relative z-10 min-h-full px-12 py-16 text-white bg-cover bg-top bg-no-repeat" style={{ backgroundImage: "url('/cargolink-road.png')" }}>
                    <h2 className="font-baloo text-3xl font-bold">
                        CargoLink nasıl çalışır?
                    </h2>

                    <ol className="mt-6 list-decimal space-y-4 pl-6">
                        <li>Taşıyıcı şirketini ve araçlarını tanıtır.</li>
                        <li>Yük sahibi rotasına uygun araçları bulur.</li>
                        <li>Taraflar özel görüşmede fiyatı belirler.</li>
                    </ol>
                </section>
            </div>
        </div>
    );
}