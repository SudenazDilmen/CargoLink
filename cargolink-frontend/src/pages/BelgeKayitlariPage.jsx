import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { merkeziBelgeListeAPI, belgeGecmisiAPI, surumKarsilastirAPI, belgeSorumluAPI, sureKontroluCalistirAPI } from '../api/belgeMerkezi.api';
import { belgeKararAPI } from '../api/belgeler.api';
import { profilBelgeKararAPI } from '../api/tasiyiciBelgeler.api';
import { belgeAc, DURUM_ETIKET } from '../utils/belgeYardimci';

const KAPSAM = { ilan: 'İlan evrakı', sirket: 'Şirket', arac: 'Araç', kisi: 'Kişisel' };
const TURLER = [
    ['sevk_irsaliyesi', 'Sevk irsaliyesi'], ['fatura', 'Fatura'], ['tasima_sozlesmesi', 'Taşıma sözleşmesi'], ['teslim_tutanagi', 'Teslim tutanağı'],
    ['arac_ruhsati', 'Araç ruhsatı'], ['trafik_sigortasi', 'Trafik sigortası'], ['arac_muayene', 'Araç muayene'], ['tasit_karti', 'Taşıt kartı'], ['ody4_belgesi', 'ODY4 belgesi'],
    ['surucu_ehliyeti', 'Sürücü ehliyeti'], ['src_belgesi', 'SRC belgesi'], ['psikoteknik', 'Psikoteknik'], ['yetki_belgesi', 'K1 yetki belgesi'], ['tir_karnesi', 'TIR karnesi'],
    ['vergi_levhasi', 'Vergi levhası'], ['ticaret_sicil', 'Ticaret sicil'], ['imza_sirkuleri', 'İmza sirküleri'],
    ['cmr', 'CMR'], ['gumruk_beyannamesi', 'Gümrük beyannamesi'], ['mensei_sahadetnamesi', 'Menşe şahadetnamesi'], ['atr_eur1', 'ATR / EUR.1'],
];
const GECERLILIK = { gecerli: 'Geçerli', yaklasiyor: 'Süresi yaklaşıyor', dolmus: 'Süresi dolmuş', suresiz: 'Süresiz' };
const GEC_SINIF = { gecerli: 'text-emerald-700', yaklasiyor: 'text-amber-700', dolmus: 'text-red-700' };
const tarih = (t) => (t ? new Date(t).toLocaleDateString('tr-TR') : '—');
const hataMesaji = (e, varsayilan) => e.response?.data?.mesaj?.split('\n').pop() || varsayilan;

export default function BelgeKayitlariPage() {
    const { kullanici } = useAuth();
    const admin = kullanici?.rol === 'admin';
    const [filtre, setFiltre] = useState({ kapsam: '', tur: '', durum: '', gecerlilik: '', q: '' });
    const [sayfa, setSayfa] = useState(1);
    const [veri, setVeri] = useState({ belgeler: [], toplam: 0, limit: 25 });
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');
    const [gecmis, setGecmis] = useState(null);
    const [secili, setSecili] = useState([]);       // karşılaştırma için seçilen iki sürüm
    const [fark, setFark] = useState(null);
    const [redId, setRedId] = useState(null);
    const [redNeden, setRedNeden] = useState('');

    const yukle = useCallback(async () => {
        try {
            const params = { ...Object.fromEntries(Object.entries(filtre).filter(([, v]) => v)), sayfa };
            const res = await merkeziBelgeListeAPI(params);
            setVeri(res.data.veri);
            setHata('');
        } catch (e) { setHata(hataMesaji(e, 'Belgeler alınamadı.')); }
    }, [filtre, sayfa]);
    useEffect(() => { yukle(); }, [yukle]);

    const filtreDegistir = (alan, deger) => { setFiltre((f) => ({ ...f, [alan]: deger })); setSayfa(1); };

    const gecmisAc = async (id) => {
        try {
            const res = await belgeGecmisiAPI(id);
            setGecmis(res.data.veri); setSecili([]); setFark(null);
        } catch (e) { setHata(hataMesaji(e, 'Geçmiş alınamadı.')); }
    };

    const sec = (id) => {
        setFark(null);
        setSecili((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2)));
    };
    const karsilastir = async () => {
        try { setFark((await surumKarsilastirAPI(secili[0], secili[1])).data.veri); }
        catch (e) { setHata(hataMesaji(e, 'Karşılaştırılamadı.')); }
    };

    const karar = async (b, k, aciklama) => {
        try {
            if (b.kapsam === 'ilan') await belgeKararAPI(b.id, k, aciklama); else await profilBelgeKararAPI(b.id, k, aciklama);
            setRedId(null); setRedNeden(''); await yukle();
            if (gecmis) await gecmisAc(b.id);
        } catch (e) { setHata(hataMesaji(e, 'İşlem başarısız.')); }
    };

    const sorumluGir = async (b) => {
        const girdi = window.prompt('Sorumlu kişinin kullanıcı kimliği (boş bırakırsanız sorumlu kaldırılır):', b.sorumlu_id ?? '');
        if (girdi === null) return;
        try { await belgeSorumluAPI(b.id, girdi.trim() || null); setBilgi('Sorumlu güncellendi.'); await yukle(); }
        catch (e) { setHata(hataMesaji(e, 'Sorumlu atanamadı.')); }
    };

    const sureKontrol = async () => {
        try { const s = (await sureKontroluCalistirAPI()).data.veri; setBilgi(`Süre kontrolü tamam: ${s.incelenen} belge incelendi, ${s.yeni_bildirim} yeni bildirim gönderildi.`); }
        catch (e) { setHata(hataMesaji(e, 'Süre kontrolü çalıştırılamadı.')); }
    };

    const dosyaAc = (b) => belgeAc(b.id, b.kapsam === 'ilan' ? 'ilan' : 'profil').catch(() => setHata('Dosya açılamadı.'));
    const sayfaSayisi = Math.max(1, Math.ceil(veri.toplam / veri.limit));
    const girdiSinif = 'rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 py-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="font-baloo text-2xl font-bold text-slate-950">Belge Kayıtları</h1>
                        <p className="mb-5 text-sm text-slate-500">
                            {admin ? 'Platformdaki tüm belgeler (ilan, şirket, araç, kişisel).' : 'Yetkili olduğunuz belgeler. Başka şirketlerin belgeleri burada görünmez.'}
                        </p>
                    </div>
                    {admin && <button onClick={sureKontrol} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Süre kontrolünü şimdi çalıştır</button>}
                </div>

                <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <select className={girdiSinif} value={filtre.kapsam} onChange={(e) => filtreDegistir('kapsam', e.target.value)}>
                        <option value="">Tüm kapsamlar</option>{Object.entries(KAPSAM).map(([k, y]) => <option key={k} value={k}>{y}</option>)}
                    </select>
                    <select className={girdiSinif} value={filtre.tur} onChange={(e) => filtreDegistir('tur', e.target.value)}>
                        <option value="">Tüm belge türleri</option>{TURLER.map(([k, y]) => <option key={k} value={k}>{y}</option>)}
                    </select>
                    <select className={girdiSinif} value={filtre.durum} onChange={(e) => filtreDegistir('durum', e.target.value)}>
                        <option value="">Tüm durumlar</option><option value="beklemede">Beklemede</option><option value="onaylandi">Onaylandı</option><option value="reddedildi">Reddedildi</option>
                    </select>
                    <select className={girdiSinif} value={filtre.gecerlilik} onChange={(e) => filtreDegistir('gecerlilik', e.target.value)}>
                        <option value="">Geçerlilik: hepsi</option>{Object.entries(GECERLILIK).map(([k, y]) => <option key={k} value={k}>{y}</option>)}
                    </select>
                    <input className={girdiSinif} placeholder="Ara: plaka, şirket, kişi, ilan…" value={filtre.q} onChange={(e) => filtreDegistir('q', e.target.value)} />
                </div>

                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {bilgi && <p className="mb-3 text-sm text-emerald-700">{bilgi}</p>}
                {veri.belgeler.length === 0 && !hata && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Bu filtrelerle belge bulunamadı.</p>}

                <div className="space-y-3">
                    {veri.belgeler.map((b) => {
                        const d = DURUM_ETIKET[b.durum];
                        return (
                            <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-950">{b.etiket} <span className="text-xs font-normal text-slate-400">v{b.surum_no} · {KAPSAM[b.kapsam]}</span></p>
                                        <p className="text-sm text-slate-600">{b.sahip ?? '—'}{b.sirket?.unvan && b.kapsam !== 'sirket' ? ` · ${b.sirket.unvan}` : ''}</p>
                                        <p className="text-xs text-slate-500">
                                            Yükleyen: {b.yukleyen ?? '—'} · Sorumlu: {b.sorumlu ?? 'atanmamış'} · Onaylayan: {b.onaylayan ?? '—'}
                                        </p>
                                        <p className={`text-xs ${GEC_SINIF[b.gecerlilik_durumu] ?? 'text-slate-500'}`}>
                                            Son geçerlilik: {tarih(b.gecerlilik_tarihi)}{b.gecerlilik_durumu ? ` · ${GECERLILIK[b.gecerlilik_durumu]}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${d?.sinif}`}>{d?.yazi ?? b.durum}</span>
                                        <button onClick={() => dosyaAc(b)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50">Aç</button>
                                        <button onClick={() => gecmisAc(b.id)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50">Geçmiş / sürümler</button>
                                        {b.kapsam !== 'ilan' && <button onClick={() => sorumluGir(b)} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50">Sorumlu ata</button>}
                                    </div>
                                </div>
                                {b.durum === 'reddedildi' && b.red_aciklamasi && <p className="mt-2 text-xs text-red-700">Ret nedeni: {b.red_aciklamasi}</p>}
                                {admin && b.durum === 'beklemede' && (
                                    <div className="mt-3">
                                        {redId === b.id ? (
                                            <div>
                                                <textarea value={redNeden} onChange={(e) => setRedNeden(e.target.value)} rows={2} placeholder="Ret nedeni (zorunlu)" className="w-full rounded-xl border border-slate-300 p-2 text-sm" />
                                                <div className="mt-2 flex gap-2">
                                                    <button onClick={() => karar(b, 'reddedildi', redNeden)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white">Reddet</button>
                                                    <button onClick={() => { setRedId(null); setRedNeden(''); }} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Vazgeç</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex gap-2">
                                                <button onClick={() => karar(b, 'onaylandi')} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white">Onayla</button>
                                                <button onClick={() => setRedId(b.id)} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-medium text-red-700">Reddet</button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
                    <span>Toplam {veri.toplam} belge</span>
                    <div className="flex items-center gap-2">
                        <button disabled={sayfa <= 1} onClick={() => setSayfa((s) => s - 1)} className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40">Önceki</button>
                        <span>{sayfa} / {sayfaSayisi}</span>
                        <button disabled={sayfa >= sayfaSayisi} onClick={() => setSayfa((s) => s + 1)} className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40">Sonraki</button>
                    </div>
                </div>

                {gecmis && (
                    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={() => setGecmis(null)}>
                        <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-start justify-between">
                                <div>
                                    <h2 className="font-baloo text-xl font-bold text-slate-950">{gecmis.etiket} — sürüm geçmişi</h2>
                                    <p className="text-xs text-slate-500">Yeni sürüm yüklenince önceki onay yeni sürüme aktarılmaz; yeni sürüm onaylanana kadar son onaylı sürüm geçerli kalır.</p>
                                </div>
                                <button onClick={() => setGecmis(null)} className="rounded-lg border border-slate-300 px-3 py-1 text-sm">Kapat</button>
                            </div>
                            <div className="mt-4 space-y-2">
                                {gecmis.surumler.map((s) => (
                                    <label key={s.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${s.gecerli ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200'}`}>
                                        <input type="checkbox" checked={secili.includes(s.id)} onChange={() => sec(s.id)} className="mt-1" />
                                        <div className="flex-1">
                                            <p className="font-medium">v{s.surum_no} {s.gecerli && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">Geçerli sürüm</span>}
                                                {s.yerine_gecildi && <span className="ml-2 text-xs text-slate-500">(yerine yenisi geçti)</span>}</p>
                                            <p className="text-xs text-slate-600">{s.dosya_adi} · {tarih(s.yuklenme_tarihi)} · Yükleyen: {s.yukleyen ?? '—'} · Onaylayan: {s.onaylayan ?? '—'} · Geçerlilik: {tarih(s.gecerlilik_tarihi)}</p>
                                        </div>
                                        <span className={`rounded-full px-2 py-0.5 text-xs ${DURUM_ETIKET[s.durum]?.sinif}`}>{DURUM_ETIKET[s.durum]?.yazi}</span>
                                        <button type="button" onClick={(e) => { e.preventDefault(); dosyaAc(s); }} className="rounded-lg border border-slate-300 px-2 py-1 text-xs">Aç</button>
                                    </label>
                                ))}
                            </div>
                            <div className="mt-3">
                                <button disabled={secili.length !== 2} onClick={karsilastir} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">İki sürümü karşılaştır</button>
                                {secili.length !== 2 && <span className="ml-2 text-xs text-slate-500">Karşılaştırmak için iki sürüm seçin.</span>}
                            </div>
                            {fark && (
                                <table className="mt-4 w-full text-sm">
                                    <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Alan</th><th>v{fark.eski.surum_no}</th><th>v{fark.yeni.surum_no}</th></tr></thead>
                                    <tbody>
                                        {fark.farklar.map((f) => (
                                            <tr key={f.alan} className={f.degisti ? 'bg-amber-50' : ''}>
                                                <td className="py-1 pr-3 font-medium">{f.etiket}</td><td className="pr-3">{f.once}</td><td>{f.sonra}{f.degisti ? ' •' : ''}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
