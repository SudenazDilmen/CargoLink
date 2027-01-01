import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sohbet from '../components/Sohbet';
import TeklifBelgeYukle from '../components/TeklifBelgeYukle';
import TeklifBelgeleri from '../components/TeklifBelgeleri';
import { istekDetayAPI, istekKabulAPI, istekRedAPI } from '../api/istekler.api';
import { teklifKabulAPI, teklifRedAPI } from '../api/teklifler.api';

const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;
const tarih = (t) => (t ? new Date(t).toLocaleDateString('tr-TR') : '—');

// Adımlar: 1) istek + belgeler 2) yazışma 3) taşıyıcı kabulü 4) işveren son onayı (iş başlar)
function Adimlar({ durum, taraf }) {
    const sira = durum === 'beklemede' ? 2 : durum === 'tasiyici_onayladi' ? 4 : durum === 'kabul_edildi' ? 5 : 0;   // şu anki adım (5: hepsi bitti)
    const adimlar = [
        ['1', taraf === 'tasiyici' ? 'İsteği ve belgeleri inceleyin' : 'İstek gönderildi'],
        ['2', 'İşveren ile yazışın'],
        ['3', 'Taşıyıcı isteği kabul eder'],
        ['4', 'İşveren son onayı verir, iş başlar'],
    ];
    if (sira === 0) return null;
    return (
        <ol className="mb-5 grid gap-2 sm:grid-cols-4">
            {adimlar.map(([n, e], i) => {
                const bitti = i + 1 < sira, suan = i + 1 === sira;
                return (
                    <li key={n} className={`rounded-xl border px-3 py-2 text-xs ${bitti ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : suan ? 'border-slate-900 bg-white font-semibold text-slate-900' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                        <span className="mr-1 font-bold">{bitti ? '✓' : n}</span>{e}
                    </li>
                );
            })}
        </ol>
    );
}

export default function IstekDetayPage() {
    const { ilanId } = useParams();
    const navigate = useNavigate();
    const [d, setD] = useState(null);
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');
    const [mesgul, setMesgul] = useState(false);
    const [belgelerTamam, setBelgelerTamam] = useState(true);

    const yukle = useCallback(async () => {
        try { setD((await istekDetayAPI(ilanId)).data.veri); }
        catch (e) { setHata(e.response?.data?.mesaj || 'İstek alınamadı.'); }
    }, [ilanId]);
    useEffect(() => { yukle(); }, [yukle]);

    const islem = async (fn, basari) => {
        setHata(''); setBilgi(''); setMesgul(true);
        try { await fn(); setBilgi(basari); await yukle(); }
        catch (e) { setHata(e.response?.data?.mesaj || 'İşlem yapılamadı.'); }
        finally { setMesgul(false); }
    };

    if (!d) return (
        <div className="min-h-screen bg-slate-50"><Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">{hata ? <p className="text-sm text-red-600">{hata}</p> : <p className="text-sm text-slate-500">Yükleniyor…</p>}</main>
        </div>
    );

    const tasiyiciMi = d.taraf === 'tasiyici';
    const belgeBekliyor = d.istenen_belgeler.length > 0 && d.eksik_belgeler.length > 0;
    const kapali = d.durum === 'reddedildi' || d.ilan_durum === 'iptal';
    const karsiAd = tasiyiciMi ? d.isveren : d.tasiyici;

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <Link to={tasiyiciMi ? '/panel?sekme=istekler' : '/isveren'} className="text-sm text-slate-600 underline">← {tasiyiciMi ? 'İşveren istekleri' : 'Gönderdiğim istekler'}</Link>
                <div className="mb-4 mt-2 flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="font-baloo text-2xl font-bold text-slate-950">{d.baslik}</h1>
                        <p className="text-sm text-slate-600">{tasiyiciMi ? `İşveren: ${d.isveren}` : `Taşıyıcı: ${d.tasiyici}`}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${d.durum === 'kabul_edildi' ? 'bg-emerald-100 text-emerald-800' : kapali ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'}`}>
                        {kapali ? 'Kapandı' : d.durum_etiket}
                    </span>
                </div>

                <Adimlar durum={kapali ? '' : d.durum} taraf={d.taraf} />

                {hata && <p className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{hata}</p>}
                {bilgi && <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{bilgi}</p>}

                <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">İş bilgileri</h2>
                    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        <div><dt className="text-xs text-slate-500">Güzergâh</dt><dd className="font-medium text-slate-900">{d.cikis_sehri} → {d.varis_sehri}</dd></div>
                        <div><dt className="text-xs text-slate-500">Teklif edilen ücret</dt><dd className="font-medium text-slate-900">{tl(d.fiyat)}</dd></div>
                        <div><dt className="text-xs text-slate-500">Yük türü · tonaj</dt><dd className="font-medium text-slate-900">{d.yuk_turu} · {d.tonaj} ton</dd></div>
                        <div><dt className="text-xs text-slate-500">Yükleme → teslim</dt><dd className="font-medium text-slate-900">{tarih(d.yukleme_tarihi)} → {tarih(d.teslim_tarihi)}{d.acil_mi && ' · 🔥 Acil'}</dd></div>
                        {d.esya_ozelligi && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Eşya özelliği</dt><dd className="text-slate-900">{d.esya_ozelligi}</dd></div>}
                        {d.aciklama && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Açıklama</dt><dd className="whitespace-pre-wrap text-slate-900">{d.aciklama}</dd></div>}
                    </dl>
                </section>

                {d.istenen_belgeler.length > 0 && (
                    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="mb-2 font-baloo text-lg font-bold text-slate-950">İstenen belgeler</h2>
                        {tasiyiciMi && d.durum === 'beklemede' && !kapali
                            ? <TeklifBelgeYukle ilanId={d.ilan_id} onDurum={(t) => { setBelgelerTamam(t); yukle(); }} />
                            : <>
                                <p className="mb-1 text-sm text-slate-600">{d.istenen_belgeler.map((b) => b.etiket).join(', ')}</p>
                                {d.belgeler.length > 0 ? <TeklifBelgeleri belgeler={d.belgeler} /> : <p className="text-xs text-amber-800">Taşıyıcı henüz belge yüklemedi.</p>}
                            </>}
                        {!tasiyiciMi && d.durum === 'beklemede' && d.belgeler.length > 0 && <div className="mt-2"><TeklifBelgeleri belgeler={d.belgeler} /></div>}
                    </section>
                )}

                {!kapali && d.durum !== 'kabul_edildi' && (
                    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">💬 Görüşme</h2>
                        <Sohbet ilanId={d.ilan_id} karsiId={tasiyiciMi ? undefined : d.karsi_id} karsiAd={karsiAd} />
                        <p className="mt-2 text-[11px] text-slate-500">Her mesajda karşı tarafa bildirim gider. Detaylarda anlaşınca taşıyıcı isteği kabul eder.</p>
                    </section>
                )}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="mb-3 font-baloo text-lg font-bold text-slate-950">Karar</h2>
                    {kapali && <p className="text-sm text-slate-600">Bu istek kapandı.</p>}

                    {!kapali && tasiyiciMi && d.durum === 'beklemede' && (
                        <>
                            {belgeBekliyor && <p className="mb-3 text-sm text-amber-800">İsteği kabul etmeden önce istenen belgeleri yükleyin: {d.eksik_belgeler.join(', ')}.</p>}
                            <div className="flex flex-wrap gap-3">
                                <button disabled={mesgul || belgeBekliyor || !belgelerTamam} onClick={() => islem(() => istekKabulAPI(d.teklif_id), 'İsteği kabul ettiniz. İşverenin son onayı bekleniyor.')}
                                    className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-40">İsteği kabul et</button>
                                <button disabled={mesgul} onClick={() => { if (window.confirm('İsteği reddetmek istediğinize emin misiniz?')) islem(() => istekRedAPI(d.teklif_id), 'İstek reddedildi.'); }}
                                    className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40">Reddet</button>
                            </div>
                        </>
                    )}
                    {!kapali && tasiyiciMi && d.durum === 'tasiyici_onayladi' && <p className="text-sm text-slate-700">İsteği kabul ettiniz. İşveren son onayı verince iş başlar; bildirim alacaksınız.</p>}

                    {!kapali && !tasiyiciMi && d.durum === 'beklemede' && (
                        <>
                            <p className="mb-3 text-sm text-slate-700">Taşıyıcı isteği inceliyor. Anlaşınca isteği kabul edecek ve size bildirim gelecek.</p>
                            <button disabled={mesgul} onClick={() => { if (window.confirm('İsteği geri çekmek istiyor musunuz?')) islem(() => teklifRedAPI(d.teklif_id), 'İstek geri çekildi.'); }}
                                className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40">İsteği geri çek</button>
                        </>
                    )}
                    {!kapali && !tasiyiciMi && d.durum === 'tasiyici_onayladi' && (
                        <>
                            <p className="mb-3 text-sm text-slate-700">Taşıyıcı isteği kabul etti. Son onayı verdiğinizde iş başlar ve taşıyıcının iletişim/takip bilgileri açılır.</p>
                            <div className="flex flex-wrap gap-3">
                                <button disabled={mesgul} onClick={() => islem(async () => { await teklifKabulAPI(d.teklif_id); navigate(`/ilanlar/${d.ilan_id}`); }, 'İş başlatıldı.')}
                                    className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40">Onayla ve işi başlat</button>
                                <button disabled={mesgul} onClick={() => { if (window.confirm('Vazgeçmek istediğinize emin misiniz?')) islem(() => teklifRedAPI(d.teklif_id), 'İstek iptal edildi.'); }}
                                    className="rounded-xl border border-red-200 px-5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40">Vazgeç</button>
                            </div>
                        </>
                    )}

                    {d.durum === 'kabul_edildi' && (
                        <div>
                            <p className="mb-2 text-sm text-emerald-800">✅ İş başladı. Takip, ödeme ve mesajlaşma iş ekranındadır.</p>
                            <Link to={`/ilanlar/${d.ilan_id}`} className="inline-block rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800">İşe git</Link>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
