import { useState, useEffect, useCallback } from 'react';
import { istenenBelgelerAPI, teklifBelgeYukleAPI } from '../api/teklifBelgeleri.api';

const MAX_BOYUT = 5 * 1024 * 1024;

const dosyaOku = (dosya) => new Promise((coz, red) => {
    const o = new FileReader();
    o.onload = () => coz(String(o.result));
    o.onerror = () => red(new Error('Dosya okunamadı.'));
    o.readAsDataURL(dosya);
});

// Teklif verirken: işverenin ilanda istediği işe özel belgeler yüklenir. Hepsi yüklenmeden yeni teklif gönderilemez.
export default function TeklifBelgeYukle({ ilanId, onDurum }) {
    const [veri, setVeri] = useState(null);
    const [hata, setHata] = useState('');
    const [yukleniyor, setYukleniyor] = useState('');

    const yukle = useCallback(async () => {
        try {
            const v = (await istenenBelgelerAPI(ilanId)).data.veri;
            setVeri(v);
            onDurum?.(v.istenen.every((x) => x.belge));
        } catch (e) {
            setHata(e.response?.data?.mesaj || 'Belge listesi alınamadı.');
        }
    }, [ilanId, onDurum]);
    useEffect(() => { yukle(); }, [yukle]);

    const sec = async (tur, e) => {
        const dosya = e.target.files?.[0];
        e.target.value = '';
        if (!dosya) return;
        setHata('');
        if (dosya.size > MAX_BOYUT) { setHata('Dosya 5 MB sınırını aşıyor.'); return; }
        setYukleniyor(tur);
        try {
            await teklifBelgeYukleAPI(ilanId, { belge_turu: tur, dosya_adi: dosya.name, icerik_base64: await dosyaOku(dosya) });
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || err.message || 'Belge yüklenemedi.');
        } finally {
            setYukleniyor('');
        }
    };

    if (!veri) return hata ? <p className="text-sm text-red-600">{hata}</p> : null;
    if (veri.istenen.length === 0) return null;

    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-gray-700">İşveren bu iş için şu belgeleri istiyor *</p>
            <p className="mb-2 text-[11px] text-slate-500">PDF, JPG veya PNG · en fazla 5 MB. {veri.teklif_var ? 'Yüklediğiniz belge teklifinize eklenir.' : 'Belgeler teklifinizle birlikte işverene gider.'}</p>
            <ul className="space-y-2">
                {veri.istenen.map((x) => (
                    <li key={x.tur} className="flex items-center justify-between gap-2 text-sm">
                        <span className="min-w-0">
                            <span className="block truncate text-gray-800">{x.etiket}</span>
                            <span className={`block truncate text-[11px] ${x.belge ? 'text-emerald-700' : 'text-amber-800'}`}>
                                {yukleniyor === x.tur ? 'Yükleniyor…' : x.belge ? `✓ ${x.belge.dosya_adi}` : 'Henüz yüklenmedi'}
                            </span>
                        </span>
                        <label className="flex-shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100">
                            {x.belge ? 'Değiştir' : 'Dosya seç'}
                            <input type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" disabled={!!yukleniyor} onChange={(e) => sec(x.tur, e)} />
                        </label>
                    </li>
                ))}
            </ul>
            {hata && <p className="mt-2 text-xs text-red-600">{hata}</p>}
        </div>
    );
}
