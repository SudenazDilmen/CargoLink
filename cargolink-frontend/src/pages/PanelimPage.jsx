import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import AraclarBolumu from '../components/AraclarBolumu';
import CanliHarita from '../components/CanliHarita';
import { gelenIsteklerAPI } from '../api/istekler.api';
import { sirketGetirAPI, sirketGuncelleAPI } from '../api/sirket.api';
import { YUK_TURLERI } from '../utils/yukTurleri';
import api from '../api/axios';
import { teklifVerebilir, rolIn } from '../utils/yetki';

const DURUM = {
    beklemede: 'bg-amber-100 text-amber-900',
    tasiyici_onayladi: 'bg-blue-100 text-blue-800',
    kabul_edildi: 'bg-emerald-100 text-emerald-800',
    reddedildi: 'bg-red-100 text-red-700',
};
const tl = (n) => `₺${Number(n).toLocaleString('tr-TR')}`;
const tarih = (t) => new Date(t).toLocaleDateString('tr-TR');

function IsteklerSekmesi({ istekler, hata }) {
    if (hata) return <p className="text-sm text-red-600">{hata}</p>;
    if (!istekler) return <p className="text-sm text-slate-500">Yükleniyor…</p>;
    if (istekler.length === 0) return <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Henüz işverenlerden gelen bir istek yok. İstek geldiğinde bildirim alırsınız.</p>;
    return (
        <ul className="space-y-3">
            {istekler.map((i) => {
                const kapali = i.ilan_durum === 'iptal' && i.durum !== 'kabul_edildi';
                return (
                    <li key={i.teklif_id}>
                        <Link to={`/istekler/${i.ilan_id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-400">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-semibold text-slate-900">{i.baslik}</p>
                                    <p className="text-sm text-slate-600">{i.cikis_sehri} → {i.varis_sehri} · {i.yuk_turu} · {i.tonaj} ton · {tl(i.fiyat)}</p>
                                    <p className="mt-1 text-xs text-slate-500">İşveren: {i.isveren} · Yükleme {tarih(i.yukleme_tarihi)}{i.istenen_belgeler.length > 0 && ` · ${i.istenen_belgeler.length} belge isteniyor`}</p>
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${kapali ? 'bg-slate-200 text-slate-700' : DURUM[i.durum]}`}>{kapali ? 'Kapandı' : i.durum_etiket}</span>
                                    {i.okunmamis_mesaj > 0 && <span className="rounded-full bg-red-700 px-2 py-0.5 text-[11px] font-medium text-white">{i.okunmamis_mesaj} yeni mesaj</span>}
                                </div>
                            </div>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

// İşverenlerin taşıyıcıyı incelerken göreceği profil bilgileri: taşınan yük türleri ve kısa tanıtım
function ProfilKarti({ yetkili }) {
    const [p, setP] = useState(null);
    const [mesaj, setMesaj] = useState('');
    const [hata, setHata] = useState('');
    const [mesgul, setMesgul] = useState(false);
    useEffect(() => {
        sirketGetirAPI().then((r) => setP({ yuk_turleri: r.data.veri.sirket.yuk_turleri || [], hakkinda: r.data.veri.sirket.hakkinda || '', sehir: r.data.veri.sirket.sehir || '' })).catch(() => {});
    }, []);
    if (!p) return null;
    const sec = (y) => setP((x) => ({ ...x, yuk_turleri: x.yuk_turleri.includes(y) ? x.yuk_turleri.filter((k) => k !== y) : [...x.yuk_turleri, y] }));
    const kaydet = async () => {
        setMesaj(''); setHata(''); setMesgul(true);
        try { await sirketGuncelleAPI({ yuk_turleri: p.yuk_turleri, hakkinda: p.hakkinda, sehir: p.sehir }); setMesaj('Profiliniz güncellendi.'); }
        catch (e) { setHata(e.response?.data?.mesaj || 'Kaydedilemedi.'); }
        finally { setMesgul(false); }
    };
    return (
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-baloo text-lg font-bold text-slate-950">Profilim <span className="text-sm font-normal text-slate-500">· işverenler sizi incelerken görür</span></h2>
            <p className="mb-3 text-xs text-slate-500">Taşıdığınız yük türlerini seçin; işverenler yük türüne göre süzdüğünde yalnızca bunu belirten taşıyıcılar çıkar. Telefon ve e-postanız paylaşılmaz.</p>
            <div className="mb-3 flex flex-wrap gap-2">
                {YUK_TURLERI.map((y) => (
                    <button key={y} type="button" disabled={!yetkili} aria-pressed={p.yuk_turleri.includes(y)} onClick={() => sec(y)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${p.yuk_turleri.includes(y) ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-700 hover:border-slate-500'}`}>{y}</button>
                ))}
            </div>
            <input disabled={!yetkili} maxLength={100} placeholder="Bulunduğunuz şehir" value={p.sehir} onChange={(e) => setP({ ...p, sehir: e.target.value })} className="mb-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64" />
            <textarea disabled={!yetkili} rows={3} maxLength={1000} placeholder="Kendinizi / şirketinizi kısaca tanıtın (deneyim, çalıştığınız güzergâhlar…)" value={p.hakkinda} onChange={(e) => setP({ ...p, hakkinda: e.target.value })} className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {yetkili && <button onClick={kaydet} disabled={mesgul} className="mt-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">{mesgul ? 'Kaydediliyor…' : 'Profili kaydet'}</button>}
            {mesaj && <p className="mt-2 text-sm text-emerald-700">{mesaj}</p>}
            {hata && <p className="mt-2 text-sm text-red-600">{hata}</p>}
        </section>
    );
}

// Taşıyıcı paneli: 1) Araçlarım ve durumları  2) İşverenden gelen görüşmeler ve iş istekleri
export default function PanelimPage() {
    const { kullanici } = useAuth();
    const [arama, setArama] = useSearchParams();
    const istekGorebilir = teklifVerebilir(kullanici);
    const sekme = istekGorebilir && arama.get('sekme') === 'istekler' ? 'istekler' : 'araclar';
    const [istekler, setIstekler] = useState(null);
    const [istekHata, setIstekHata] = useState('');
    const [aktifIs, setAktifIs] = useState(null);
    const bireysel = kullanici?.hesap_turu === 'bireysel_tasiyici';

    useEffect(() => {
        if (!istekGorebilir) return;
        gelenIsteklerAPI().then((r) => setIstekler(r.data.veri || [])).catch((e) => setIstekHata(e.response?.data?.mesaj || 'İstekler alınamadı.'));
    }, [istekGorebilir]);

    // Bireysel taşıyıcı aynı anda tek iş yürütür: kabul edilmiş ve sürmekte olan iş "Aktif İş"tir
    useEffect(() => {
        if (!bireysel) return;
        api.get('/teklifler/benim').then((r) => setAktifIs((r.data.veri || []).find((t) => t.durum === 'kabul_edildi' && t.ilan?.durum === 'eslesme') || null)).catch(() => setAktifIs(null));
    }, [bireysel]);

    const bekleyen = (istekler || []).filter((i) => i.durum === 'beklemede' && i.ilan_durum === 'aktif').length;
    const tamAd = `${kullanici?.ad || ''} ${kullanici?.soyad || ''}`.trim();
    const sekmeDugme = (k, etiket, rozet) => (
        <button onClick={() => setArama(k === 'araclar' ? {} : { sekme: k })} aria-current={sekme === k}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${sekme === k ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'}`}>
            {etiket}{rozet > 0 && <span className="ml-2 rounded-full bg-red-700 px-2 py-0.5 text-[11px] text-white">{rozet}</span>}
        </button>
    );

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <div className="mb-5">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">Panelim</h1>
                    <p className="text-sm text-slate-500">{tamAd}{kullanici?.sirket?.tur === 'kurumsal' && ` · ${kullanici.sirket.unvan}`}</p>
                </div>

                <div className="mb-5 flex flex-wrap gap-2">
                    {sekmeDugme('araclar', '🚛 Araçlarım ve durumları')}
                    {istekGorebilir && sekmeDugme('istekler', '📨 İşverenden gelen istekler', bekleyen)}
                </div>

                {sekme === 'araclar' && (
                    <>
                        {bireysel && (
                            <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <h2 className="mb-1 font-baloo text-lg font-bold text-slate-950">🚛 Aktif İş</h2>
                                {aktifIs ? (
                                    <>
                                        <p className="text-sm font-semibold text-slate-900"><Link to={`/ilanlar/${aktifIs.ilan_id}`} className="underline">{aktifIs.ilan?.baslik}</Link></p>
                                        <p className="mb-3 text-xs text-slate-600">{aktifIs.ilan?.cikis_sehri} → {aktifIs.ilan?.varis_sehri}</p>
                                        <CanliHarita ilanId={aktifIs.ilan_id} rol="tasiyici" />
                                    </>
                                ) : <p className="text-sm text-slate-500">Şu an yürüttüğünüz bir iş yok. Bir isteği kabul edip işveren son onayı verince iş burada görünür.</p>}
                            </section>
                        )}
                        <ProfilKarti yetkili={!kullanici?.sirket || rolIn(kullanici, 'sahip', 'yonetici')} />
                        <AraclarBolumu bireysel={bireysel} />
                    </>
                )}
                {sekme === 'istekler' && <IsteklerSekmesi istekler={istekler} hata={istekHata} />}
            </main>
        </div>
    );
}
