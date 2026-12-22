import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { anaSayfa } from '../utils/yetki';
import { uyeliklerimAPI, aktifSirketSecAPI, sirketeKatilAPI } from '../api/sirket.api';
import BildirimZili from './BildirimZili';

export default function Navbar() {
    const { kullanici, kullaniciTamAd, cikisYap, sirketiGuncelle } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuAcik, setMenuAcik] = useState(false);
    const [uyelikler, setUyelikler] = useState([]);
    const [hata, setHata] = useState('');

    const tasiyiciMi = kullanici?.rol === 'tasiyici';
    useEffect(() => {
        if (!tasiyiciMi) return;
        let iptal = false;
        uyeliklerimAPI().then((r) => { if (!iptal) setUyelikler(r.data.veri); }).catch(() => {});
        return () => { iptal = true; };
    }, [tasiyiciMi, kullanici?.sirket?.id]);

    const sirketDegistir = async (id) => {
        setHata('');
        try {
            const r = await aktifSirketSecAPI(id);
            sirketiGuncelle(r.data.veri);
            setMenuAcik(false);
            navigate(anaSayfa({ ...kullanici, sirket: r.data.veri }), { replace: true });   // yeni şirketin rolüne uygun ana sayfa
        } catch (e) { setHata(e.response?.data?.mesaj || 'Şirket değiştirilemedi.'); }
    };
    const davetleKatil = async () => {
        const kod = window.prompt('Davet kodunu girin (CL-XXXXXXXX):');
        if (!kod) return;
        setHata('');
        try {
            await sirketeKatilAPI(kod);
            setUyelikler((await uyeliklerimAPI()).data.veri);
        } catch (e) { setHata(e.response?.data?.mesaj || 'Katılamadınız.'); }
    };

    const isActive = (path) =>
        location.pathname === path
            ? 'text-cargo-500 font-semibold'
            : 'text-gray-500 hover:text-cargo-400';

    const isverenLinks = [
        { to: '/ilanlar', label: 'Tüm İlanlar' },
        { to: '/ilanlar/olustur', label: ' İlan Oluştur' },
        { to: '/isveren', label: 'Panelim' },
    ];

    const tasiyiciLinks = [
        { to: '/ilanlar', label: 'İlanlar' },
        { to: '/tasiyici', label: 'Panelim' },
        { to: '/belgelerim', label: 'Belge Merkezi' },
    ];

    const adminLinks = [
        { to: '/admin/belgeler', label: 'Belge İnceleme' },
        { to: '/belge-kayitlari', label: 'Tüm Belgeler' },
    ];

    // Taşıyıcı menüsü şirket içi role göre belirlenir (sunucu yine de her isteği ayrıca denetler)
    const tasiyiciMenu = (() => {
        const rol = kullanici?.sirket?.rol;
        const kurumsal = kullanici?.hesap_turu === 'kurumsal_tasiyici';
        if (rol === 'surucu') return [{ to: '/gorevlerim', label: 'Görevlerim' }, { to: '/belgelerim', label: 'Belge Merkezi' }];
        if (rol === 'belge_sorumlusu') return [{ to: '/belgelerim', label: 'Belge Merkezi' }, { to: '/belge-kayitlari', label: 'Belge Kayıtları' }, { to: '/araclar', label: 'Araçlar' }, { to: '/sirket', label: 'Şirketim' }];
        if (rol === 'filo_yoneticisi') return [{ to: '/araclar', label: 'Araçlarım' }, { to: '/suruculer', label: 'Sürücüler' }, { to: '/filo', label: 'Filo Haritası' }, { to: '/belge-kayitlari', label: 'Araç Belgeleri' }, { to: '/sirket', label: 'Şirketim' }];
        if (rol === 'operasyon') return [{ to: '/kurumsal', label: 'Panel' }, { to: '/ilanlar', label: 'İlanlar' }, { to: '/tasimalar', label: 'Taşımalar' }, { to: '/araclar', label: 'Araçlarım' }, { to: '/suruculer', label: 'Sürücüler' }, { to: '/filo', label: 'Filo Haritası' }, { to: '/sirket', label: 'Şirketim' }];
        if (rol === 'yonetici') return [{ to: '/kurumsal', label: 'Panel' }, { to: '/ilanlar', label: 'İlanlar' }, { to: '/tasimalar', label: 'Taşımalar' }, { to: '/belgelerim', label: 'Belge Merkezi' }, { to: '/araclar', label: 'Araçlarım' }, { to: '/suruculer', label: 'Sürücüler' }, { to: '/filo', label: 'Filo Haritası' }, { to: '/sirket', label: 'Ayarlar' }];
        return kurumsal
            ? [{ to: '/kurumsal', label: 'Panel' }, { to: '/ilanlar', label: 'İlanlar' }, { to: '/tasiyici', label: 'Tekliflerim' }, { to: '/tasimalar', label: 'Taşımalar' }, { to: '/belgelerim', label: 'Belge Merkezi' }, { to: '/araclar', label: 'Araçlarım' }, { to: '/suruculer', label: 'Sürücüler' }, { to: '/filo', label: 'Filo Haritası' }, { to: '/sirket', label: 'Ayarlar' }]
            : tasiyiciLinks;
    })();

    const hesapEtiketi = kullanici?.rol === 'isveren' ? 'İşveren'
        : kullanici?.rol === 'admin' ? 'Yönetici'
            : kullanici?.sirket?.rol && kullanici.sirket.rol !== 'sahip' ? 'Çalışan'
            : kullanici?.hesap_turu === 'kurumsal_tasiyici' ? 'Kurumsal'
                : 'Taşıyıcı';

    const links = kullanici?.rol === 'isveren' ? isverenLinks
        : kullanici?.rol === 'tasiyici' ? tasiyiciMenu
            : kullanici?.rol === 'admin' ? adminLinks : [];

    const handleCikis = () => {
        cikisYap();
        navigate('/giris');
    };

    const tamAd = kullaniciTamAd || `${kullanici?.ad || ''} ${kullanici?.soyad || ''}`.trim();
    const ilkHarf = tamAd?.[0]?.toUpperCase() || '?';

    return (
        <nav className="bg-white border-b border-gray-100 sticky top-0 z-40 shadow-sm">
            <div className="max-w-7xl mx-auto px-4">
                <div className="flex items-center justify-between h-14">

                    <Link to="/" className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-slate-800 rounded-lg flex items-center justify-center">
                            <span className="text-white text-xs font-bold">CL</span>
                        </div>
                        <span className="font-baloo font-bold text-slate-800 text-xl">CargoLink</span>
                    </Link>

                    <div className="hidden md:flex items-center gap-6">
                        {links.map((l) => (
                            <Link key={l.to} to={l.to}
                                className={`text-sm transition-colors font-medium ${isActive(l.to)}`}>
                                {l.label}
                            </Link>
                        ))}
                    </div>

                    {kullanici ? (
                        <div className="flex items-center gap-1">
                            <BildirimZili />
                            <div className="relative">
                                <button onClick={() => setMenuAcik(!menuAcik)}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors">
                                    <div className="w-7 h-7 bg-slate-200 rounded-full flex items-center justify-center">
                                        <span className="text-slate-800 text-xs font-bold">{ilkHarf}</span>
                                    </div>
                                    <div className="hidden md:block text-left">
                                        <p className="text-xs font-semibold text-gray-800 leading-tight">{tamAd}</p>
                                        {kullanici.sirket?.tur === 'kurumsal' && <p className="max-w-[160px] truncate text-[11px] text-slate-500 leading-tight">{kullanici.sirket.unvan}</p>}
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                        ${kullanici.rol === 'isveren' ? 'bg-slate-100 text-slate-900' : 'bg-blue-100 text-blue-700'}`}>
                                            {hesapEtiketi}
                                        </span>
                                    </div>
                                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {menuAcik && (
                                    <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-lg border border-gray-100 py-2 z-50">
                                        <Link to="/profil" onClick={() => setMenuAcik(false)}
                                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-slate-100">
                                            👤 Profilim
                                        </Link>
                                        {tasiyiciMi && (
                                            <>
                                                <hr className="my-1 border-gray-100" />
                                                <p className="px-4 pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Çalıştığım şirket</p>
                                                {uyelikler.map((u) => (
                                                    <button key={u.sirket_id} disabled={u.aktif_secili} onClick={() => sirketDegistir(u.sirket_id)}
                                                        className={`w-full px-4 py-1.5 text-left text-sm ${u.aktif_secili ? 'font-semibold text-slate-900' : 'text-gray-700 hover:bg-slate-100'}`}>
                                                        {u.aktif_secili ? '✓ ' : ''}{u.unvan}
                                                    </button>
                                                ))}
                                                <button onClick={davetleKatil} className="w-full px-4 py-1.5 text-left text-sm text-slate-600 hover:bg-slate-100">＋ Davet koduyla katıl</button>
                                                {hata && <p className="px-4 py-1 text-xs text-red-600">{hata}</p>}
                                            </>
                                        )}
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
