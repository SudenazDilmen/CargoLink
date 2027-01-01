import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AraclarBolumu from '../components/AraclarBolumu';
import { useAuth } from '../context/AuthContext';

export default function AraclarPage() {
    const [arama] = useSearchParams();
    const { kullanici } = useAuth();
    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-3xl px-4 py-8">
                <div className="mb-2 flex items-center justify-between gap-3">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">Araçlarım</h1>
                    <Link to="/filo" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-white">🗺️ Filo haritası</Link>
                </div>
                {arama.get('ilk') === '1' && (
                    <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                        🎉 Hesabınız oluşturuldu. Şirketinizin araçlarını buradan ekleyin; her araç için ruhsat, trafik sigortası, muayene ve taşıt kartı belgelerini Belge Merkezi'nden yüklersiniz.
                    </p>
                )}
                <p className="mb-5 text-sm text-slate-500">Yalnızca <strong>onaylı</strong> araçlar işlere atanabilir. Belgeleri <Link to="/belgelerim" className="underline">Belge Merkezi</Link>'nden yükleyin.</p>
                <AraclarBolumu bireysel={kullanici?.hesap_turu === 'bireysel_tasiyici'} />
            </main>
        </div>
    );
}
