import { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { takipDurumAPI, konumGonderAPI, asamaIlerletAPI } from '../api/takip.api';

const YENILEME_MS = 5000;        // sunucudan durum yenileme
const GONDERME_ARALIGI_MS = 5000; // taşıyıcının konum gönderme sıklığı
const DEMO_SURE_MS = 45000;       // demo aracın çıkıştan varışa gitme süresi
const ORTALAMA_HIZ = 60;          // backend ile aynı varsayım (km/sa)

const ikon = (emoji, arkaplan) =>
    L.divIcon({
        className: '',
        html: `<div style="width:38px;height:38px;border-radius:50%;background:${arkaplan};border:3px solid #fff;
            box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:20px">${emoji}</div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
    });

const aracIkon = ikon('🚛', '#0f172a');
const cikisIkon = ikon('📦', '#2563eb');
const varisIkon = ikon('📍', '#16a34a');

const arasi = (a, b, t) => ({
    enlem: a.enlem + (b.enlem - a.enlem) * t,
    boylam: a.boylam + (b.boylam - a.boylam) * t,
});

const sureYazi = (saat) => {
    if (saat == null) return '-';
    if (saat < 1) return `${Math.max(1, Math.round(saat * 60))} dk`;
    const s = Math.floor(saat);
    const dk = Math.round((saat - s) * 60);
    return dk ? `${s} sa ${dk} dk` : `${s} sa`;
};

const oncekiYazi = (sn) => {
    if (sn == null) return '';
    if (sn < 60) return `${sn} sn önce`;
    if (sn < 3600) return `${Math.round(sn / 60)} dk önce`;
    return `${Math.round(sn / 3600)} sa önce`;
};

// rol: 'isveren' | 'tasiyici'
export default function CanliHarita({ ilanId, rol }) {
    const [veri, setVeri] = useState(null);
    const [hata, setHata] = useState('');
    const [demo, setDemo] = useState(false);
    const [demoIlerleme, setDemoIlerleme] = useState(0);
    const [paylasiyor, setPaylasiyor] = useState(false);
    const [paylasimMesaj, setPaylasimMesaj] = useState('');
    const [asamaYukleniyor, setAsamaYukleniyor] = useState(false);

    const haritaDiv = useRef(null);
    const harita = useRef(null);
    const katmanlar = useRef({ arac: null, cizgi: null, sinirlarAyarlandi: false });
    const sonGonderim = useRef(0);

    const yukle = useCallback(async () => {
        try {
            const res = await takipDurumAPI(ilanId);
            setVeri(res.data.veri);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Takip bilgisi alınamadı.');
        }
    }, [ilanId]);

    // Sunucudan periyodik yenileme
    useEffect(() => {
        yukle();
        const z = setInterval(() => { if (!document.hidden) yukle(); }, YENILEME_MS);
        return () => clearInterval(z);
    }, [yukle]);

    // Haritayı bir kez kur
    useEffect(() => {
        if (!haritaDiv.current || harita.current) return undefined;
        const m = L.map(haritaDiv.current, { scrollWheelZoom: false }).setView([39, 35], 6);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 18,
            attribution: '© OpenStreetMap katkıcıları',
        }).addTo(m);
        harita.current = m;
        return () => {
            m.remove();
            harita.current = null;
            katmanlar.current = { arac: null, cizgi: null, sinirlarAyarlandi: false };
        };
    }, []);

    // Çıkış, varış ve güzergâh çizgisi
    useEffect(() => {
        const m = harita.current;
        if (!m || !veri?.cikis || !veri?.varis) return;
        if (katmanlar.current.cizgi) return;
        const a = [veri.cikis.enlem, veri.cikis.boylam];
        const b = [veri.varis.enlem, veri.varis.boylam];
        L.marker(a, { icon: cikisIkon }).addTo(m).bindTooltip(`Çıkış: ${veri.cikis.ad}`);
        L.marker(b, { icon: varisIkon }).addTo(m).bindTooltip(`Varış: ${veri.varis.ad}`);
        katmanlar.current.cizgi = L.polyline([a, b], { color: '#2563eb', weight: 4, opacity: 0.7, dashArray: '8 10' }).addTo(m);
        m.fitBounds(L.latLngBounds([a, b]), { padding: [50, 50] });
        katmanlar.current.sinirlarAyarlandi = true;
    }, [veri]);

    // Demo animasyonu
    useEffect(() => {
        if (!demo) return undefined;
        const adim = 250;
        const z = setInterval(() => {
            setDemoIlerleme((p) => Math.min(1, p + adim / DEMO_SURE_MS));
        }, adim);
        return () => clearInterval(z);
    }, [demo]);

    // Aracın görüntülenen konumu: demo açıksa simülasyon, değilse sunucudaki gerçek konum
    const gosterilen = (() => {
        if (!veri?.cikis || !veri?.varis) return null;
        if (demo) return arasi(veri.cikis, veri.varis, demoIlerleme);
        return veri.konum ? { enlem: veri.konum.enlem, boylam: veri.konum.boylam } : null;
    })();

    useEffect(() => {
        const m = harita.current;
        if (!m) return;
        if (!gosterilen) {
            if (katmanlar.current.arac) { katmanlar.current.arac.remove(); katmanlar.current.arac = null; }
            return;
        }
        const nokta = [gosterilen.enlem, gosterilen.boylam];
        if (!katmanlar.current.arac) {
            katmanlar.current.arac = L.marker(nokta, { icon: aracIkon, zIndexOffset: 1000 }).addTo(m);
        } else {
            katmanlar.current.arac.setLatLng(nokta);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gosterilen?.enlem, gosterilen?.boylam]);

    // Taşıyıcı: telefonun gerçek konumunu paylaş
    useEffect(() => {
        if (!paylasiyor) return undefined;
        setPaylasimMesaj('Konum bekleniyor...');
        const id = navigator.geolocation.watchPosition(
            async (pos) => {
                const simdi = Date.now();
                if (simdi - sonGonderim.current < GONDERME_ARALIGI_MS) return;
                sonGonderim.current = simdi;
                try {
                    await konumGonderAPI(ilanId, pos.coords.latitude, pos.coords.longitude);
                    setPaylasimMesaj(`Konum paylaşılıyor (doğruluk ≈ ${Math.round(pos.coords.accuracy)} m)`);
                    yukle();
                } catch (err) {
                    setPaylasimMesaj(err.response?.data?.mesaj || 'Konum gönderilemedi.');
                }
            },
            (err) => {
                setPaylasimMesaj(err.code === 1
                    ? 'Konum izni reddedildi. Tarayıcı ayarlarından izin verin.'
                    : 'Konum alınamadı. Açık alanda tekrar deneyin.');
                setPaylasiyor(false);
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
        );
        return () => navigator.geolocation.clearWatch(id);
    }, [paylasiyor, ilanId, yukle]);

    const asamaIlerlet = async () => {
        setAsamaYukleniyor(true);
        try {
            await asamaIlerletAPI(ilanId);
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Aşama güncellenemedi.');
        } finally {
            setAsamaYukleniyor(false);
        }
    };

    const demoDegistir = () => {
        setPaylasiyor(false);
        setDemoIlerleme(0);
        setDemo((d) => !d);
    };

    const paylasimDegistir = () => {
        setDemo(false);
        if (paylasiyor) {
            setPaylasiyor(false);
            setPaylasimMesaj('');
            return;
        }
        if (!('geolocation' in navigator)) {
            setPaylasimMesaj('Bu tarayıcı konum özelliğini desteklemiyor.');
            return;
        }
        const guvenli = window.isSecureContext || ['localhost', '127.0.0.1'].includes(window.location.hostname);
        if (!guvenli) {
            setPaylasimMesaj('Konum paylaşımı için sayfa HTTPS üzerinden açılmalıdır.');
            return;
        }
        setPaylasiyor(true);
    };

    // Gösterilecek mesafe bilgileri
    const m = veri?.mesafe;
    let kalanKm = m?.kalan_km ?? null;
    let kalanSaat = m?.kalan_saat ?? null;
    let ilerleme = m?.ilerleme_yuzde ?? 0;
    if (demo && m) {
        kalanKm = Math.round(m.toplam_km * (1 - demoIlerleme));
        kalanSaat = Math.round((kalanKm / ORTALAMA_HIZ) * 10) / 10;
        ilerleme = Math.round(demoIlerleme * 100);
    }

    const k = veri?.konum;
    const durumRozeti = demo
        ? { yazi: 'SİMÜLASYON', sinif: 'bg-amber-100 text-amber-900' }
        : k?.guncel
            ? { yazi: '● Canlı', sinif: 'bg-emerald-100 text-emerald-800' }
            : k
                ? { yazi: `Son bilinen konum · ${oncekiYazi(k.saniye_once)}`, sinif: 'bg-slate-100 text-slate-700' }
                : { yazi: 'Konum bekleniyor', sinif: 'bg-slate-100 text-slate-700' };

    const tasiyiciMi = rol === 'tasiyici' && veri?.yazma !== false;   // belge sorumlusu yalnızca izler
    const isDevam = veri?.ilan?.durum === 'eslesme';

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-1 flex items-center justify-between gap-3">
                <h2 className="font-baloo text-lg font-bold text-slate-950">🗺️ Canlı Takip</h2>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${durumRozeti.sinif}`}>{durumRozeti.yazi}</span>
            </div>
            <p className="mb-4 text-xs text-slate-500">
                {tasiyiciMi
                    ? 'Telefonunuzun konumunu paylaşarak işverenin yükünü haritada izlemesini sağlayın.'
                    : veri?.tasiyici
                        ? `${veri.tasiyici.sirket_unvan || `${veri.tasiyici.ad} ${veri.tasiyici.soyad}`}${veri.tasiyici.plaka ? ` · ${veri.tasiyici.plaka}` : ''} aracının konumu haritada görünür.`
                        : 'Taşıyıcı konum paylaştığında araç haritada görünür.'}
            </p>

            {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
            {!tasiyiciMi && veri?.iletisim && (
                <p className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    📞 İletişim (şirket yetkilisi): <strong>{veri.iletisim.unvan}</strong> · {veri.iletisim.ad}
                    {veri.iletisim.telefon && <> · <a href={`tel:${veri.iletisim.telefon}`} className="underline">{veri.iletisim.telefon}</a></>}
                    {veri.iletisim.eposta && <> · {veri.iletisim.eposta}</>}
                </p>
            )}
            {veri && (!veri.cikis || !veri.varis) && (
                <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Bu ilanın şehirleri tanınamadı, güzergâh çizilemiyor.
                </p>
            )}

            {veri?.sapma?.sapti && !demo && (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    ⚠️ Rota sapması: araç tahmini güzergâhtan yaklaşık {veri.sapma.sapma_km} km uzakta
                    (eşik {veri.sapma.esik_km} km). Güzergâh kuş uçuşu çizgiyle karşılaştırıldığı için yol yapısından kaynaklı sapmalar olabilir.
                </div>
            )}

            <div ref={haritaDiv} className="z-0 h-80 w-full overflow-hidden rounded-xl border border-slate-200" />

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Kalan mesafe</p>
                    <p className="text-base font-semibold text-slate-950">{kalanKm != null ? `${kalanKm} km` : '-'}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Tahmini süre</p>
                    <p className="text-base font-semibold text-slate-950">{sureYazi(kalanSaat)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">İlerleme</p>
                    <p className="text-base font-semibold text-slate-950">%{ilerleme}</p>
                </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-slate-900 transition-all" style={{ width: `${ilerleme}%` }} />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
                Kesikli çizgi kuş uçuşu güzergâhtır; mesafe ve süre yaklaşık tahmindir (kuş uçuşu × 1,3, ortalama 60 km/sa).
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
                {tasiyiciMi && isDevam && (
                    <button
                        onClick={paylasimDegistir}
                        className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                            paylasiyor ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-slate-950 text-white hover:bg-slate-800'
                        }`}
                    >
                        {paylasiyor ? '⏹ Konum paylaşımını durdur' : '📡 Konumumu paylaş'}
                    </button>
                )}
                {isDevam && (
                    <button
                        onClick={demoDegistir}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
                    >
                        {demo ? '⏹ Demoyu durdur' : '▶ Demo modu (simülasyon)'}
                    </button>
                )}
            </div>
            {paylasimMesaj && <p className="mt-2 text-xs text-slate-600">{paylasimMesaj}</p>}
            {demo && (
                <p className="mt-2 text-xs text-amber-800">
                    Demo modunda araç, çıkıştan varışa kendiliğinden ilerler. Bu bir simülasyondur ve sunucuya kaydedilmez.
                </p>
            )}
            {veri?.tasima && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-950">Taşıma durumu</h3>
                        <span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-medium text-white">{veri.tasima.etiket}</span>
                    </div>
                    <ol className="space-y-3">
                        {veri.tasima.adimlar.map((a) => {
                            const indeks = veri.tasima.adimlar.findIndex((x) => x.durum === veri.tasima.durum);
                            const buIndeks = veri.tasima.adimlar.findIndex((x) => x.durum === a.durum);
                            const bitti = buIndeks < indeks;
                            const simdi = buIndeks === indeks;
                            return (
                                <li key={a.durum} className="flex items-start gap-3">
                                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                                        bitti ? 'bg-emerald-500 text-white' : simdi ? 'bg-slate-900 text-white' : 'border border-slate-300 text-transparent'
                                    }`}>{bitti ? '✓' : '•'}</span>
                                    <div className="flex-1">
                                        <p className={`text-sm ${simdi ? 'font-semibold text-slate-950' : bitti ? 'text-slate-700' : 'text-slate-400'}`}>{a.etiket}</p>
                                        {a.tarih && <p className="text-[11px] text-slate-400">{new Date(a.tarih).toLocaleString('tr-TR')}</p>}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                    {tasiyiciMi && isDevam && veri.tasima.sonraki && (
                        <button
                            onClick={asamaIlerlet}
                            disabled={asamaYukleniyor}
                            className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                        >
                            {asamaYukleniyor ? 'Güncelleniyor...' : `Sonraki aşama: ${veri.tasima.sonraki.etiket}`}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
