import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Navbar from '../components/Navbar';
import { filoDurumAPI } from '../api/filo.api';

const YENILEME_MS = 5000;
const DEMO_SURE_MS = 90000;

// Demo için küçük şehir listesi (yalnızca simülasyon)
const SEHIRLER = {
    İstanbul: [41.01, 28.98], Ankara: [39.93, 32.86], İzmir: [38.42, 27.14], Konya: [37.87, 32.48],
    Bursa: [40.19, 29.06], Adana: [37.0, 35.32], Antalya: [36.9, 30.71], Samsun: [41.29, 36.33], Erzurum: [39.9, 41.27],
};
const DEMO_ROTALAR = [
    { plaka: '34 DEMO 101', cikis: 'İstanbul', varis: 'Ankara', faz: 0.0 },
    { plaka: '06 DEMO 202', cikis: 'Ankara', varis: 'Adana', faz: 0.3 },
    { plaka: '35 DEMO 303', cikis: 'İzmir', varis: 'Konya', faz: 0.55 },
    { plaka: '42 DEMO 404', cikis: 'Konya', varis: 'Antalya', faz: 0.8 },
];

const DURUM = {
    yolda: { renk: '#16a34a', etiket: 'Yolda' },
    sapma: { renk: '#dc2626', etiket: 'Rotadan saptı' },
    bosta: { renk: '#64748b', etiket: 'Boşta' },
};

const aracIkon = (plaka, renk) => L.divIcon({
    className: '',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%)">
        <div style="width:34px;height:34px;border-radius:50%;background:${renk};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:18px">🚛</div>
        <div style="margin-top:2px;background:#0f172a;color:#fff;font-size:10px;padding:1px 6px;border-radius:6px;white-space:nowrap">${plaka}</div></div>`,
    iconSize: [0, 0],
});

const demoFiloUret = (t) => DEMO_ROTALAR.map((r, i) => {
    const a = SEHIRLER[r.cikis]; const b = SEHIRLER[r.varis];
    const ilerleme = ((t / DEMO_SURE_MS) + r.faz) % 1;
    return {
        id: `demo-${i}`, plaka: r.plaka, arac_turu: 'Tir', kapasite_ton: 20, onaylandi: true, demo: true,
        konum: { enlem: a[0] + (b[0] - a[0]) * ilerleme, boylam: a[1] + (b[1] - a[1]) * ilerleme, saniye_once: 0, guncel: true },
        is: {
            baslik: `${r.cikis} → ${r.varis} (demo)`, tasima_etiket: 'Yolda',
            cikis: { ad: r.cikis, enlem: a[0], boylam: a[1] }, varis: { ad: r.varis, enlem: b[0], boylam: b[1] },
            mesafe: { ilerleme_yuzde: Math.round(ilerleme * 100) },
        },
        durum: 'yolda',
    };
});

export default function FiloPage() {
    const [veri, setVeri] = useState(null);
    const [hata, setHata] = useState('');
    const [demo, setDemo] = useState(false);
    const [demoT, setDemoT] = useState(0);
    const [secili, setSecili] = useState(null);

    const haritaDiv = useRef(null);
    const harita = useRef(null);
    const katman = useRef(null);
    const sinirAyarli = useRef(false);

    const yukle = useCallback(async () => {
        try {
            const res = await filoDurumAPI();
            setVeri(res.data.veri);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Filo bilgisi alınamadı.');
        }
    }, []);

    useEffect(() => {
        yukle();
        const z = setInterval(yukle, YENILEME_MS);
        return () => clearInterval(z);
    }, [yukle]);

    useEffect(() => {
        if (!demo) return undefined;
        const z = setInterval(() => setDemoT((x) => x + 1000), 1000);
        return () => clearInterval(z);
    }, [demo]);

    useEffect(() => {
        const m = L.map(haritaDiv.current, { scrollWheelZoom: true }).setView([39, 35], 6);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 18, attribution: '© OpenStreetMap',
        }).addTo(m);
        katman.current = L.layerGroup().addTo(m);
        harita.current = m;
        return () => { m.remove(); harita.current = null; };
    }, []);

    const gosterilen = demo ? demoFiloUret(demoT) : (veri?.araclar ?? []);

    useEffect(() => {
        const m = harita.current;
        if (!m || !katman.current) return;
        katman.current.clearLayers();
        const noktalar = [];
        gosterilen.forEach((a) => {
            if (a.is?.cikis && a.is?.varis) {
                const c = [a.is.cikis.enlem, a.is.cikis.boylam]; const v = [a.is.varis.enlem, a.is.varis.boylam];
                L.polyline([c, v], { color: '#2563eb', weight: 2, opacity: 0.35, dashArray: '6 8' }).addTo(katman.current);
            }
            if (a.konum) {
                const p = [a.konum.enlem, a.konum.boylam];
                noktalar.push(p);
                L.marker(p, { icon: aracIkon(a.plaka, (DURUM[a.durum] || DURUM.bosta).renk) })
                    .on('click', () => setSecili(a.id)).addTo(katman.current);
            }
        });
        if (!sinirAyarli.current && noktalar.length > 0) {
            m.fitBounds(L.latLngBounds(noktalar), { padding: [60, 60], maxZoom: 9 });
            sinirAyarli.current = true;
        }
    });

    const seciliArac = gosterilen.find((a) => a.id === secili);
    const ozet = demo
        ? { toplam: gosterilen.length, yolda: gosterilen.length, sapma: 0, bosta: 0 }
        : veri?.ozet;

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 py-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-baloo text-2xl font-bold text-slate-950">Filo haritası</h1>
                        <p className="text-xs text-slate-500">{veri?.sirket?.unvan} · tüm araçlarınız tek haritada ({YENILEME_MS / 1000} sn’de bir yenilenir)</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link to="/araclar" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-white">Araçlarım</Link>
                        <button onClick={() => { setDemo(!demo); setDemoT(0); sinirAyarli.current = false; setSecili(null); }}
                            className={`rounded-xl px-3 py-1.5 text-sm font-medium ${demo ? 'bg-amber-500 text-white' : 'border border-slate-300 text-slate-800 hover:bg-white'}`}>
                            {demo ? 'Demo’yu kapat' : 'Demo filo (simülasyon)'}
                        </button>
                    </div>
                </div>

                {demo && (
                    <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-900">
                        ⚠️ SİMÜLASYON: Gösterilen araçlar ve konumlar gerçek değildir, yalnızca birden çok aracın tek haritada nasıl görüneceğini göstermek içindir.
                    </p>
                )}
                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}

                {ozet && (
                    <div className="mb-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-white px-3 py-1 shadow-sm">Toplam: <strong>{ozet.toplam}</strong></span>
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">Yolda: <strong>{ozet.yolda}</strong></span>
                        <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">Rotadan sapan: <strong>{ozet.sapma}</strong></span>
                        <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700">Boşta: <strong>{ozet.bosta}</strong></span>
                    </div>
                )}

                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                        <div ref={haritaDiv} className="h-[480px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm" />
                    </div>

                    <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <h2 className="mb-2 text-sm font-semibold text-slate-900">Araçlar</h2>
                        <ul className="max-h-72 space-y-1 overflow-y-auto">
                            {gosterilen.length === 0 && <li className="text-xs text-slate-500">Aktif araç yok. <Link to="/araclar" className="underline">Araç ekleyin</Link>.</li>}
                            {gosterilen.map((a) => {
                                const d = DURUM[a.durum] || DURUM.bosta;
                                return (
                                    <li key={a.id}>
                                        <button onClick={() => {
                                            setSecili(a.id);
                                            if (a.konum && harita.current) harita.current.setView([a.konum.enlem, a.konum.boylam], 8);
                                        }}
                                            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${secili === a.id ? 'bg-slate-100' : ''}`}>
                                            <span className="font-medium text-slate-900">{a.plaka}</span>
                                            <span className="flex items-center gap-1 text-[11px] text-slate-600">
                                                <span style={{ background: d.renk }} className="inline-block h-2 w-2 rounded-full" />{d.etiket}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>

                        {seciliArac && (
                            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                                <p className="font-semibold text-slate-900">{seciliArac.plaka} · {seciliArac.arac_turu} · {seciliArac.kapasite_ton} ton</p>
                                {seciliArac.is ? (
                                    <>
                                        <p className="mt-1">{seciliArac.is.baslik}</p>
                                        <p>Aşama: {seciliArac.is.tasima_etiket}</p>
                                        {seciliArac.is.mesafe?.kalan_km != null && <p>Kalan: ~{Math.round(seciliArac.is.mesafe.kalan_km)} km · %{seciliArac.is.mesafe.ilerleme_yuzde}</p>}
                                        {seciliArac.is.sapma?.sapti && <p className="text-red-600">⚠ Rotadan ~{seciliArac.is.sapma.sapma_km} km uzakta</p>}
                                        {!seciliArac.demo && <Link to={`/ilanlar/${seciliArac.is.ilan_id}`} className="mt-1 inline-block underline">İş detayı</Link>}
                                    </>
                                ) : <p className="mt-1">Şu an atanmış işi yok.</p>}
                                {!seciliArac.demo && (seciliArac.konum
                                    ? <p className="mt-1 text-slate-500">Son konum: {seciliArac.konum.saniye_once < 60 ? `${seciliArac.konum.saniye_once} sn` : `${Math.round(seciliArac.konum.saniye_once / 60)} dk`} önce{seciliArac.konum.guncel ? '' : ' (eski)'}</p>
                                    : <p className="mt-1 text-slate-500">Konum paylaşılmıyor.</p>)}
                            </div>
                        )}

                        {!demo && veri?.atanmamis_isler?.length > 0 && (
                            <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                                <p className="font-semibold">Araç atanmamış işler</p>
                                {veri.atanmamis_isler.map((i) => (
                                    <p key={i.ilan_id}><Link to={`/ilanlar/${i.ilan_id}`} className="underline">{i.baslik}</Link> ({i.cikis} → {i.varis})</p>
                                ))}
                            </div>
                        )}
                    </aside>
                </div>
            </main>
        </div>
    );
}
