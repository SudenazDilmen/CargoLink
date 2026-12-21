import { useState, useEffect, useCallback } from 'react';
import { davetlerAPI, davetOlusturAPI, davetIptalAPI, uyeGuncelleAPI } from '../api/ekip.api';

const ROL_ETIKET = {
    sahip: 'Şirket sahibi', yonetici: 'Yönetici', operasyon: 'Operasyon sorumlusu', belge_sorumlusu: 'Belge sorumlusu', filo_yoneticisi: 'Filo yöneticisi', surucu: 'Sürücü',
};
const ROL_ACIKLAMA = {
    yonetici: 'Ekip, araç, filo, teklif ve işler (ödeme dahil) — şirket adına teklif verir',
    operasyon: 'Araç, filo ve taşıma yönetimi; sürücü atama; şirket adına teklif verir (ödemeyi göremez)',
    belge_sorumlusu: 'Şirket ve araç belgelerini yükler; taşımaları yalnızca izler',
    filo_yoneticisi: 'Araç, filo, araç belgeleri ve müsaitlik; şirket yönetimi, ödeme ve diğer belgeleri göremez',
    surucu: 'Yalnızca kendisine atanan taşımaları görür; konum paylaşır, aşama günceller',
};

// benimRolum: 'sahip' | 'yonetici' (yalnızca bu roller bu bölümü yönetir)
export default function EkipBolumu({ uyeler, benimRolum, yonetebilir, onYenile }) {
    const [davetler, setDavetler] = useState([]);
    const [yeniRol, setYeniRol] = useState('surucu');
    const [hata, setHata] = useState('');
    const [kopya, setKopya] = useState('');

    const verilebilir = benimRolum === 'sahip' ? ['yonetici', 'operasyon', 'belge_sorumlusu', 'filo_yoneticisi', 'surucu'] : ['operasyon', 'belge_sorumlusu', 'filo_yoneticisi', 'surucu'];

    const davetleriYukle = useCallback(async () => {
        if (!yonetebilir) return;
        try { setDavetler((await davetlerAPI()).data.veri); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Davetler alınamadı.'); }
    }, [yonetebilir]);

    useEffect(() => { davetleriYukle(); }, [davetleriYukle]);

    const davetOlustur = async () => {
        setHata('');
        try { await davetOlusturAPI(yeniRol); await davetleriYukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Davet oluşturulamadı.'); }
    };
    const davetIptal = async (id) => {
        setHata('');
        try { await davetIptalAPI(id); await davetleriYukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'İptal edilemedi.'); }
    };
    const kodKopyala = async (kod) => {
        try { await navigator.clipboard.writeText(kod); setKopya(kod); setTimeout(() => setKopya(''), 1500); } catch { /* panoya yazılamadı */ }
    };
    const uyeDegistir = async (id, veri) => {
        setHata('');
        try { await uyeGuncelleAPI(id, veri); await onYenile(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Güncellenemedi.'); }
    };

    return (
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-950">Ekip ({uyeler.length})</h2>
            {hata && <p className="mb-2 text-sm text-red-600">{hata}</p>}

            <ul className="divide-y divide-slate-100">
                {uyeler.map((u) => {
                    const duzenlenebilir = yonetebilir && u.rol !== 'sahip' && !(benimRolum === 'yonetici' && u.rol === 'yonetici');
                    return (
                        <li key={u.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 text-sm ${u.aktif ? '' : 'opacity-50'}`}>
                            <span className="text-slate-900">{u.ad} {u.soyad} <span className="text-xs text-slate-400">{u.email}</span></span>
                            <span className="flex items-center gap-2">
                                {duzenlenebilir ? (
                                    <select value={u.rol} onChange={(e) => uyeDegistir(u.id, { rol: e.target.value })}
                                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs">
                                        {[...new Set([u.rol, ...verilebilir])].map((r) => <option key={r} value={r}>{ROL_ETIKET[r]}</option>)}
                                    </select>
                                ) : (
                                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{ROL_ETIKET[u.rol]}</span>
                                )}
                                {duzenlenebilir && (
                                    <button onClick={() => uyeDegistir(u.id, { aktif: !u.aktif })} className="text-xs font-medium text-slate-700 underline">
                                        {u.aktif ? 'Pasife al' : 'Aktifleştir'}
                                    </button>
                                )}
                                {!u.aktif && <span className="text-[11px] text-slate-500">pasif</span>}
                            </span>
                        </li>
                    );
                })}
            </ul>

            {yonetebilir && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="text-sm font-medium text-slate-900">Çalışan davet et</p>
                    <p className="mb-2 text-[11px] text-slate-500">{ROL_ACIKLAMA[yeniRol]}</p>
                    <div className="flex flex-wrap items-center gap-2">
                        <select value={yeniRol} onChange={(e) => setYeniRol(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                            {verilebilir.map((r) => <option key={r} value={r}>{ROL_ETIKET[r]}</option>)}
                        </select>
                        <button onClick={davetOlustur} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">Davet kodu oluştur</button>
                    </div>

                    {davetler.length > 0 && (
                        <ul className="mt-3 space-y-2">
                            {davetler.map((d) => (
                                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                                    <span>
                                        <button onClick={() => kodKopyala(d.kod)} className="font-mono font-semibold tracking-wider text-slate-900" title="Kopyala">{d.kod}</button>
                                        <span className="ml-2 text-xs text-slate-500">{d.rol_etiket} · {new Date(d.son_kullanma).toLocaleDateString('tr-TR')} tarihine kadar</span>
                                        {kopya === d.kod && <span className="ml-2 text-xs text-emerald-700">kopyalandı</span>}
                                    </span>
                                    <button onClick={() => davetIptal(d.id)} className="text-xs font-medium text-red-600 underline">İptal et</button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="mt-2 text-[11px] text-slate-400">Kod tek kullanımlıktır. Çalışan, kayıt ekranında "Davet Kodum Var"ı seçip kodu girer.</p>
                </div>
            )}
        </div>
    );
}
