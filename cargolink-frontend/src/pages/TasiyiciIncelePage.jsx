import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import AracFoto from '../components/AracFoto';
import IstekFormu from '../components/IstekFormu';
import { tasiyiciIncelemeAPI } from '../api/tasiyiciProfil.api';

const DURUM = { bosta: ['🟢 Boşta', 'bg-emerald-100 text-emerald-800'], iste: ['🚛 İşte', 'bg-blue-100 text-blue-800'] };
const tarih = (t) => (t ? new Date(t).toLocaleDateString('tr-TR') : '—');
const kutu = 'mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

// İşveren: taşıyıcıyı inceler. İletişim bilgisi, ücret ve müşteri adı gösterilmez.
export default function TasiyiciIncelePage() {
    const { sirketId } = useParams();
    const [v, setV] = useState(null);
    const [hata, setHata] = useState('');
    const [istekAcik, setIstekAcik] = useState(false);
    const [gitti, setGitti] = useState(false);

    useEffect(() => {
        tasiyiciIncelemeAPI(sirketId).then((r) => setV(r.data.veri)).catch((e) => setHata(e.response?.data?.mesaj || 'Taşıyıcı bilgileri alınamadı.'));
    }, [sirketId]);

    if (!v) return (
        <div className="min-h-screen bg-slate-50"><Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">{hata ? <p className="text-sm text-red-600">{hata}</p> : <p className="text-sm text-slate-500">Yükleniyor…</p>}</main>
        </div>
    );
    const b = v.bilgi;

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <Link to="/tasiyicilar" className="text-sm text-slate-600 underline">← Taşıyıcılar</Link>

                <div className="mb-5 mt-2 flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="font-baloo text-2xl font-bold text-slate-950">{b.ad}</h1>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{b.tur === 'kurumsal' ? 'Kurumsal' : 'Bireysel'}</span>
                            {b.onayli ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">✓ Belgeleri onaylı</span>
                                : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900">Onay bekliyor</span>}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{b.sehir ? `📍 ${b.sehir} · ` : ''}{b.uyelik_yili} yılından beri CargoLink'te</p>
                    </div>
                    {gitti ? <span className="text-sm font-medium text-emerald-700">İstek gönderildi ✓</span>
                        : <button onClick={() => setIstekAcik(true)} className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800">İş isteği gönder</button>}
                </div>

                <section className={kutu}>
                    <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">Taşıyıcı bilgileri</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[['Puan', b.puan_sayisi > 0 ? `⭐ ${b.ortalama_puan.toFixed(1)} (${b.puan_sayisi})` : 'Henüz yok'], ['Deneyim', `${b.deneyim_yili} yıl`], ['Tamamlanan iş', b.tamamlanan_is], ['Devam eden iş', b.devam_eden_is]].map(([e, d]) => (
                            <div key={e} className="rounded-xl bg-slate-50 p-3 text-center"><p className="font-baloo text-lg font-bold text-slate-900">{d}</p><p className="text-[11px] text-slate-500">{e}</p></div>
                        ))}
                    </div>
                    <p className="mt-3 text-sm text-slate-700"><span className="text-slate-500">Taşıdığı yük türleri:</span> {b.yuk_turleri.length > 0 ? b.yuk_turleri.join(', ') : <span className="text-slate-400">Belirtilmemiş</span>}</p>
                    {b.hakkinda && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{b.hakkinda}</p>}
                    <p className="mt-3 text-[11px] text-slate-400">Puan, deneyim ve yük türleri taşıyıcının profilinden ve platformdaki işlerinden gelir. İletişim bilgileri paylaşılmaz; iş isteği ve yazışma uygulama içinden yapılır.</p>
                </section>

                <section className={kutu}>
                    <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">Araçlar ({v.araclar.length})</h2>
                    {v.araclar.length === 0 ? <p className="text-sm text-slate-500">Aktif araç yok.</p> : (
                        <ul className="space-y-5">
                            {v.araclar.map((a) => (
                                <li key={a.id}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-slate-900">{String(a.arac_turu).replace('_', ' ')} <span className="font-normal text-slate-500">· {a.kapasite_ton} ton{(a.marka || a.model_yili) && ` · ${[a.marka, a.model_yili].filter(Boolean).join(' ')}`} · {a.plaka}</span></p>
                                        <div className="flex gap-2">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${DURUM[a.durum][1]}`}>{DURUM[a.durum][0]}</span>
                                            {a.onayli && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✅ Belgeleri onaylı</span>}
                                        </div>
                                    </div>
                                    <p className={`mt-1 text-[11px] ${a.ariza_var ? 'font-medium text-red-700' : 'text-slate-500'}`}>
                                        {a.ariza_var ? '⚠️ Taşıyıcı araçta arıza bildirmiş' : '✔ Taşıyıcı bilinen arıza bildirmemiş'}{a.son_kontrol_tarihi && ` · son kontrol ${tarih(a.son_kontrol_tarihi)}`} (taşıyıcı beyanı)
                                    </p>
                                    {a.fotograflar.length > 0
                                        ? <div className="mt-2 flex flex-wrap gap-2">{a.fotograflar.map((f) => <AracFoto key={f} id={f} className="h-28 w-40" />)}</div>
                                        : <p className="mt-2 text-xs text-slate-400">Fotoğraf eklenmemiş.</p>}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className={kutu}>
                    <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">Geçmiş işler</h2>
                    {v.gecmis_isler.length === 0 ? <p className="text-sm text-slate-500">Platformda tamamlanmış iş yok.</p> : (
                        <ul className="divide-y divide-slate-100">
                            {v.gecmis_isler.map((i, n) => (
                                <li key={n} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                                    <span className="font-medium text-slate-900">{i.cikis} → {i.varis}</span>
                                    <span className="text-xs text-slate-500">{i.yuk_turu} · {i.tonaj} ton · {tarih(i.teslim_tarihi)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {v.yorumlar.length > 0 && (
                    <section className={kutu}>
                        <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">Son yorumlar</h2>
                        <ul className="space-y-3">
                            {v.yorumlar.map((y, n) => (
                                <li key={n} className="text-sm"><p className="text-xs text-slate-500">{'⭐'.repeat(y.puan)} · {tarih(y.tarih)}</p><p className="text-slate-800">{y.yorum}</p></li>
                            ))}
                        </ul>
                    </section>
                )}
            </main>
            {istekAcik && <IstekFormu tasiyici={{ sirket_id: b.sirket_id, ad: b.ad }} kapat={() => setIstekAcik(false)} gonderildi={() => { setGitti(true); setIstekAcik(false); }} />}
        </div>
    );
}
