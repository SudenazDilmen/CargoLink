import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { araclarAPI, aracEkleAPI, aracGuncelleAPI } from '../api/araclar.api';
import { aracFotoYukleAPI, aracFotoSilAPI } from '../api/tasiyiciProfil.api';
import AracFoto from './AracFoto';
import { dosyaOku } from '../utils/belgeYardimci';

const TURLER = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];
const bosForm = { plaka: '', arac_turu: 'Tir', kapasite_ton: '', marka: '', model_yili: '', notlar: '' };
const DURUM = {
    bosta: { etiket: '🟢 Boşta', stil: 'bg-emerald-100 text-emerald-800' },
    iste: { etiket: '🚛 İşte', stil: 'bg-blue-100 text-blue-800' },
    onay_bekliyor: { etiket: '⏳ Belge/onay bekliyor', stil: 'bg-amber-100 text-amber-900' },
    pasif: { etiket: '⏸ Pasif', stil: 'bg-slate-200 text-slate-700' },
};
const girdi = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
const MAX_FOTO = 5;
const MAX_BOYUT = 5 * 1024 * 1024;
const tarihYaz = (t) => (t ? new Date(t).toLocaleDateString('tr-TR') : null);

function ArizaFormu({ arac, kaydet, kapat }) {
    const [ariza, setAriza] = useState(arac.ariza_var);
    const [not, setNot] = useState(arac.ariza_notu || '');
    const [tarih, setTarih] = useState(arac.son_kontrol_tarihi ? arac.son_kontrol_tarihi.slice(0, 10) : '');
    return (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="checkbox" className="h-4 w-4 accent-slate-950" checked={ariza} onChange={(e) => setAriza(e.target.checked)} /> Araçta bilinen bir arıza var
            </label>
            {ariza && <input maxLength={500} placeholder="Arıza notu (örn. fren balatası)" value={not} onChange={(e) => setNot(e.target.value)} className={`mt-2 w-full ${girdi}`} />}
            <label className="mt-2 block text-xs text-slate-600">Son bakım / arıza kontrol tarihi
                <input type="date" max={new Date().toISOString().slice(0, 10)} value={tarih} onChange={(e) => setTarih(e.target.value)} className={`mt-1 block ${girdi}`} />
            </label>
            <div className="mt-3 flex gap-2">
                <button onClick={() => kaydet({ ariza_var: ariza, ...(ariza ? { ariza_notu: not } : {}), son_kontrol_tarihi: tarih || null })} className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-medium text-white">Kaydet</button>
                <button onClick={kapat} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700">Vazgeç</button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Bu bilgi sizin beyanınızdır; platform araç muayenesi yapmaz.</p>
        </div>
    );
}

// Taşıyıcının araçları: bilgiler, durum (boşta / işte / onay bekliyor / pasif), arıza kontrol bilgisi ve yeni araç ekleme
export default function AraclarBolumu({ bireysel = false }) {
    const [araclar, setAraclar] = useState(null);
    const [form, setForm] = useState(bosForm);
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');
    const [mesgul, setMesgul] = useState(false);
    const [arizaAcik, setArizaAcik] = useState(null);

    const yukle = useCallback(async () => {
        try { setAraclar((await araclarAPI()).data.veri); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Araçlar alınamadı.'); }
    }, []);
    useEffect(() => { yukle(); }, [yukle]);

    const ekle = async (e) => {
        e.preventDefault();
        setHata(''); setBilgi(''); setMesgul(true);
        try {
            const res = await aracEkleAPI({ ...form, kapasite_ton: Number(form.kapasite_ton), model_yili: form.model_yili ? Number(form.model_yili) : null });
            setBilgi(res.data.mesaj); setForm(bosForm); await yukle();
        } catch (err) { setHata(err.response?.data?.mesaj || 'Araç eklenemedi.'); }
        finally { setMesgul(false); }
    };

    const guncelle = async (a, veri, basari) => {
        setHata(''); setBilgi('');
        try { await aracGuncelleAPI(a.id, veri); setArizaAcik(null); if (basari) setBilgi(basari); await yukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Güncellenemedi.'); }
    };

    const fotoYukle = async (a, e) => {
        const dosya = e.target.files?.[0];
        e.target.value = '';
        if (!dosya) return;
        setHata(''); setBilgi('');
        if (!/^image\/(jpeg|png)$/.test(dosya.type)) { setHata('Yalnızca JPG veya PNG fotoğraf yükleyebilirsiniz.'); return; }
        if (dosya.size > MAX_BOYUT) { setHata('Fotoğraf 5 MB sınırını aşıyor.'); return; }
        try { await aracFotoYukleAPI(a.id, await dosyaOku(dosya)); setBilgi('Fotoğraf yüklendi.'); await yukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Fotoğraf yüklenemedi.'); }
    };
    const fotoSil = async (a, fotoId) => {
        if (!window.confirm('Fotoğraf silinsin mi?')) return;
        try { await aracFotoSilAPI(a.id, fotoId); await yukle(); }
        catch (err) { setHata(err.response?.data?.mesaj || 'Fotoğraf silinemedi.'); }
    };

    const say = (d) => (araclar || []).filter((a) => a.durum === d).length;
    const arizali = (araclar || []).filter((a) => a.ariza_var).length;
    const ekleyebilir = !bireysel || (araclar && araclar.length === 0);

    return (
        <div>
            {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
            {bilgi && <p className="mb-3 text-sm text-emerald-700">{bilgi}</p>}

            {araclar && araclar.length > 0 && (
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[['Toplam', araclar.length, 'text-slate-900'], ['Boşta', say('bosta'), 'text-emerald-700'], ['İşte', say('iste'), 'text-blue-700'], ['Onay bekliyor', say('onay_bekliyor'), 'text-amber-800'], ['Arızalı', arizali, 'text-red-700']].map(([e, d, r]) => (
                        <div key={e} className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
                            <p className={`font-baloo text-2xl font-bold ${r}`}>{d}</p><p className="text-[11px] text-slate-500">{e}</p>
                        </div>
                    ))}
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                {!araclar ? <p className="text-sm text-slate-500">Yükleniyor…</p> : araclar.length === 0 ? (
                    <p className="text-sm text-slate-500">Henüz araç yok. Aşağıdan araç ekleyin.</p>
                ) : (
                    <ul className="divide-y divide-slate-100">
                        {araclar.map((a) => (
                            <li key={a.id} className="py-3">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-900">{a.plaka} <span className="font-normal text-slate-500">· {String(a.arac_turu).replace('_', ' ')} · {a.kapasite_ton} ton{(a.marka || a.model_yili) && ` · ${[a.marka, a.model_yili].filter(Boolean).join(' ')}`}</span></p>
                                        {a.notlar && <p className="text-[11px] text-slate-500">{a.notlar}</p>}
                                        {a.aktif_isler.length > 0 && (
                                            <p className="text-[11px] text-slate-600">Şu an: {a.aktif_isler.map((i) => <Link key={i.id} to={`/ilanlar/${i.id}`} className="mr-2 underline">{i.baslik}</Link>)}</p>
                                        )}
                                        <p className={`mt-1 text-[11px] ${a.ariza_var ? 'font-medium text-red-700' : 'text-slate-500'}`}>
                                            {a.ariza_var ? `⚠️ Arıza bildirildi${a.ariza_notu ? `: ${a.ariza_notu}` : ''}` : '✔ Bilinen arıza yok'}
                                            {a.son_kontrol_tarihi && <span className="font-normal text-slate-500"> · son kontrol {tarihYaz(a.son_kontrol_tarihi)}</span>}
                                        </p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${DURUM[a.durum].stil}`}>{DURUM[a.durum].etiket}</span>
                                        <div className="flex gap-3">
                                            <button onClick={() => setArizaAcik(arizaAcik === a.id ? null : a.id)} className="text-xs font-medium text-slate-700 underline">Arıza kontrolü</button>
                                            <button onClick={() => guncelle(a, { aktif: !a.aktif })} className="text-xs font-medium text-slate-700 underline">{a.aktif ? 'Pasife al' : 'Aktifleştir'}</button>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <p className="mb-1 text-[11px] font-medium text-slate-600">📷 Fotoğraflar ({a.fotograflar.length}/{MAX_FOTO}) <span className="font-normal text-slate-400">· işverenler taşıyıcıyı incelerken görür</span></p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {a.fotograflar.map((f) => <AracFoto key={f} id={f} onSil={() => fotoSil(a, f)} />)}
                                        {a.fotograflar.length < MAX_FOTO && (
                                            <label className="flex h-24 w-32 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-slate-500">
                                                + Fotoğraf ekle<span className="text-[10px] text-slate-400">JPG/PNG · 5 MB</span>
                                                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => fotoYukle(a, e)} />
                                            </label>
                                        )}
                                    </div>
                                </div>
                                {arizaAcik === a.id && <ArizaFormu arac={a} kaydet={(v) => guncelle(a, v, 'Arıza kontrol bilgisi kaydedildi.')} kapat={() => setArizaAcik(null)} />}
                            </li>
                        ))}
                    </ul>
                )}
                {araclar?.some((a) => a.durum === 'onay_bekliyor') && (
                    <p className="mt-3 text-xs text-slate-500">Onay bekleyen araçlar için ruhsat, trafik sigortası, muayene ve taşıt kartı belgelerini <Link to="/belgelerim" className="underline">Belge Merkezi</Link>'nden yükleyin.</p>
                )}
            </div>

            {ekleyebilir && (
                <form onSubmit={ekle} className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="font-baloo text-lg font-bold text-slate-950">Yeni araç ekle</h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <input required placeholder="Plaka (34 ABC 123)" value={form.plaka} onChange={(e) => setForm({ ...form, plaka: e.target.value })} className={`${girdi} uppercase`} />
                        <select value={form.arac_turu} onChange={(e) => setForm({ ...form, arac_turu: e.target.value })} className={girdi}>
                            {TURLER.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                        </select>
                        <input required type="number" step="0.1" min="0.1" max="100" placeholder="Kapasite (ton)" value={form.kapasite_ton} onChange={(e) => setForm({ ...form, kapasite_ton: e.target.value })} className={girdi} />
                        <input placeholder="Marka (isteğe bağlı)" maxLength={60} value={form.marka} onChange={(e) => setForm({ ...form, marka: e.target.value })} className={girdi} />
                        <input type="number" min="1980" max="2100" placeholder="Model yılı" value={form.model_yili} onChange={(e) => setForm({ ...form, model_yili: e.target.value })} className={girdi} />
                        <input placeholder="Not (isteğe bağlı)" maxLength={500} value={form.notlar} onChange={(e) => setForm({ ...form, notlar: e.target.value })} className={girdi} />
                    </div>
                    <button disabled={mesgul} className="mt-3 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">{mesgul ? 'Ekleniyor…' : 'Aracı ekle'}</button>
                </form>
            )}
        </div>
    );
}
