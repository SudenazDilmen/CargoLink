import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';

export default function Navbar() {
    const { kullanici, kullaniciTamAd, cikisYap } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuAcik, setMenuAcik] = useState(false);

    const isActive = (path) =>
        location.pathname + location.search === path
            ? 'text-cargo-500 font-semibold'
            : 'text-gray-500 hover:text-cargo-400';

    const isverenLinks = [
        { to: '/', label: 'Ana Sayfa' },
        { to: '/isveren', label: 'Taşıyıcı ve Araç Bul' },
        { to: '/isveren?sayfa=taleplerim', label: 'Taleplerim' },
        { to: '/isveren?sayfa=gorusmeler', label: 'Görüşmeler' },
        { to: '/isveren?sayfa=yardim', label: 'Yardım' },
    ];

    const tasiyiciLinks = [
        { to: '/tasiyici', label: 'Filom' },
    ];

    const links = kullanici?.rol === 'isveren' ? isverenLinks
        : kullanici?.rol === 'tasiyici' ? tasiyiciLinks : [];

    const handleCikis = () => {
        cikisYap();
        navigate('/giris');
    };

    const tamAd = kullaniciTamAd || `${kullanici?.ad || ''} ${kullanici?.soyad || ''}`.trim();
    const ilkHarf = tamAd?.[0]?.toUpperCase() || '?';

    return (
        <nav className="bg-white border-b border-gray-100 sticky top-0 z-40 shadow-sm">
            <div className="max-w-7xl mx-auto px-4">
                <div className="flex flex-wrap items-center justify-between min-h-14 py-2">

                    <Link to="/" className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-slate-800 rounded-lg flex items-center justify-center">
                            <span className="text-white text-xs font-bold">CL</span>
                        </div>
                        <span className="font-baloo font-bold text-slate-800 text-xl">CargoLink</span>
                    </Link>

                    <div className="order-last flex w-full flex-wrap items-center gap-x-5 gap-y-2 py-2 xl:order-none xl:w-auto">
                        {links.map((l) => (
                            <Link key={l.to} to={l.to} onClick={()=>setMenuAcik(false)}
                                className={`text-sm transition-colors font-medium ${isActive(l.to)}`}>
                                {l.label}
                            </Link>
                        ))}
                    </div>

                    {kullanici ? (
                        <div className="flex items-center gap-1">
                            <div className="relative">
                                <button onClick={() => setMenuAcik(!menuAcik)}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors">
                                    <div className="w-7 h-7 bg-slate-200 rounded-full flex items-center justify-center">
                                        <span className="text-slate-800 text-xs font-bold">{ilkHarf}</span>
                                    </div>
                                    <div className="hidden md:block text-left">
                                        <p className="max-w-40 truncate text-xs font-semibold text-gray-800 leading-tight">{tamAd}</p>
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                        ${kullanici.rol === 'isveren' ? 'bg-slate-100 text-slate-900' : 'bg-blue-100 text-blue-700'}`}>
                                            {kullanici.rol === 'isveren' ? 'İşveren' : 'Taşıyıcı'}
                                        </span>
                                    </div>
                                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {menuAcik && (
                                    <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-lg border border-gray-100 py-2 z-50">
                                        <Link to="/profil" onClick={() => setMenuAcik(false)}
                                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-slate-100">
                                            👤 Profilim
                                        </Link>
                                        <hr className="my-1 border-gray-100" />
                                        <button onClick={handleCikis}
                                            className="w-full text-left flex items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-50">
                                            🚪 Çıkış Yap
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="flex gap-2">
                            <Link to="/giris"
                                className="text-sm text-gray-500 hover:text-cargo-400 px-3 py-1.5 rounded-xl hover:bg-cargo-50">
                                Giriş Yap
                            </Link>
                            <Link to="/kayit"
                                className="text-sm bg-cargo-300 hover:bg-cargo-400 text-white px-4 py-1.5 rounded-xl font-medium">
                                Kayıt Ol
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </nav>
    );
}
