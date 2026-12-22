import { useState, useEffect, useCallback } from 'react';
import { odemeDurumAPI, emanteAlAPI, serbestBirakAPI } from '../api/odemeler.api';

const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;
const tarih = (t) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// Simüle edilmiş emanet ödeme kartı. ilanDurumu değişince (ör. iş tamamlandı) yeniden yüklenir.
export default function OdemeKarti({ ilanId, ilanDurum }) {
    const [veri, setVeri] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [islem, setIslem] = useState(false);
    const [hata, setHata] = useState('');

    const yukle = useCallback(async () => {
        try {
            const res = await odemeDurumAPI(ilanId);
            setVeri(res.data.veri);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Ödeme bilgisi alınamadı.');
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId]);

    useEffect(() => { yukle(); }, [yukle, ilanDurum]);

    const calistir = async (fn) => {
        setIslem(true);
        setHata('');
        try {
            await fn(ilanId);
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'İşlem başarısız.');
        } finally {
            setIslem(false);
        }
    };

    if (yukleniyor) return null;
    if (!veri) {
        return hata ? <p className="text-xs text-red-500">{hata}</p> : null;
    }

    const isveren = veri.rol === 'isveren';
    const odeme = veri.odeme;
    if (!odeme && ilanDurum === 'iptal') return null;   // iptal edilmiş ve hiç emanete alınmamış iş

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-1">
                <h2 className="font-baloo font-bold text-lg text-gray-800">💳 Ödeme (Emanet)</h2>
                <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">
                    SİMÜLASYON
                </span>
            </div>
            <p className="text-xs text-slate-600 mb-4">Gerçek para hareketi yoktur; emanet akışının gösterimidir.</p>

            <p className="font-baloo font-bold text-3xl text-slate-800 mb-3">
                {tl(odeme ? odeme.tutar : veri.tutar)}
            </p>

            {!odeme && (
                isveren ? (
                    ilanDurum === 'eslesme' ? (
                        <>
                            <p className="text-sm text-gray-600 mb-3">
                                Anlaşılan tutarı emanete alın. İş tamamlanınca taşıyıcıya serbest bırakırsınız.
                            </p>
                            <button onClick={() => calistir(emanteAlAPI)} disabled={islem}
                                className="bg-slate-950 enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-60 text-white text-sm px-4 py-2 rounded-xl font-medium transition-colors">
                                {islem ? '...' : 'Ödemeyi Emanete Al'}
                            </button>
                        </>
                    ) : (
                        <p className="text-sm text-slate-600">İş tamamlandı, ancak bu ilan için emanete alınmış ödeme yok.</p>
                    )
                ) : (
                    <p className="text-sm text-slate-600">İşveren henüz ödemeyi emanete almadı.</p>
                )
            )}

            {odeme?.durum === 'emanette' && (
                <>
                    <span className="inline-block text-xs bg-blue-100 text-blue-700 px-2.5 py-1 rounded-full font-medium mb-2">
                        🔒 Emanette
                    </span>
                    <p className="text-xs text-slate-600 mb-3">Emanete alındı: {tarih(odeme.olusturma_tarihi)}</p>
                    {isveren ? (
                        ilanDurum === 'tamamlandi' ? (
                            <button onClick={() => calistir(serbestBirakAPI)} disabled={islem}
                                className="bg-slate-950 enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-60 text-white text-sm px-4 py-2 rounded-xl font-medium transition-colors">
                                {islem ? '...' : 'Ödemeyi Serbest Bırak'}
                            </button>
                        ) : (
                            <p className="text-sm text-slate-600">İş tamamlanınca ödemeyi serbest bırakabilirsiniz.</p>
                        )
                    ) : (
                        <p className="text-sm text-slate-600">İş tamamlanıp işveren onaylayınca tutar size aktarılır.</p>
                    )}
                </>
            )}

            {odeme?.durum === 'serbest_birakildi' && (
                <>
                    <span className="inline-block text-xs bg-slate-200 text-slate-950 px-2.5 py-1 rounded-full font-medium mb-2">
                        ✅ Serbest bırakıldı
                    </span>
                    <p className="text-xs text-slate-600">{tarih(odeme.serbest_tarihi)}</p>
                </>
            )}

            {(odeme?.durum === 'iade_edildi' || odeme?.durum === 'kismi_iade') && (
                <>
                    <span className="inline-block text-xs bg-red-100 text-red-800 px-2.5 py-1 rounded-full font-medium mb-2">
                        ↩️ {odeme.durum === 'iade_edildi' ? 'İade edildi (iş iptal)' : 'Kısmi iade (iş iptal)'}
                    </span>
                    <p className="text-sm text-slate-700">
                        İşverene iade: <strong>{tl(odeme.iade_tutari)}</strong>
                        {odeme.durum === 'kismi_iade' && <> · Taşıyıcıya aktarılan: <strong>{tl(odeme.tutar - odeme.iade_tutari)}</strong></>}
                    </p>
                    {odeme.iade_tarihi && <p className="text-xs text-slate-600">{tarih(odeme.iade_tarihi)}</p>}
                </>
            )}

            {hata && <p className="text-xs text-red-500 mt-2">{hata}</p>}
        </div>
    );
}
