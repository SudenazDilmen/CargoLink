import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import IstekFormu from '../components/IstekFormu';
import { ILLER } from '../utils/iller';
import { YUK_TURLERI } from '../utils/yukTurleri';
import { tasiyiciAraAPI } from '../api/eslestirme.api';

const KAYNAK = {
    devam_eden_is: 'devam eden işinin varış ili',
    arac_konumu: 'araç konumu',
    son_is: 'son işinin varış ili',
    kayitli_sehir: 'kayıtlı şehri',
};
const YARICAPLAR = [[100, '100 km'], [200, '200 km'], [300, '300 km'], [500, '500 km'], [3000, 'Hepsi']];
const bugun = () => new Date().toISOString().slice(0, 10);
const inputSinifi = 'w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-500';

export default function TasiyicilarPage() {
    const [form, setForm] = useState({ cikis: '', varis: '', tarih: '', tonaj: '', yaricap: '300', onayli: false, yuk_turu: '' });
    const [sonuc, setSonuc] = useState(null);          // güncel liste (filtresiz: tüm taşıyıcılar; filtreli: uyanlar)
    const [filtreli, setFiltreli] = useState(false);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [hata, setHata] = useState('');
    const [istekHedef, setIstekHedef] = useState(null); // istek formu açık olan taşıyıcı
    const [gonderilen, setGonderilen] = useState({});   // sirket_id -> istek gönderildi
    const degistir = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

    const getir = async (params, filtre) => {
        setHata(''); setYukleniyor(true);
        try {
            setSonuc((await tasiyiciAraAPI(params)).data.veri);
            setFiltreli(filtre);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Taşıyıcılar getirilemedi.');
        } finally {
            setYukleniyor(false);
        }
    };

    // Sayfa açılınca filtre uygulanmadan sistemdeki tüm taşıyıcılar gelir
    useEffect(() => { getir({}, false); }, []);

    const konumFiltresi = form.cikis || form.varis || form.tarih;
    const hazir = konumFiltresi
        ? !!(form.cikis && form.varis && form.tarih && form.cikis !== form.varis)
        : !!(form.yuk_turu || form.tonaj || form.onayli);

    const ara = (e) => {
        e.preventDefault();
        const params = {};
        if (konumFiltresi) Object.assign(params, { cikis: form.cikis, varis: form.varis, tarih: form.tarih, yaricap: form.yaricap });
        if (form.tonaj) params.tonaj = form.tonaj;
        if (form.yuk_turu) params.yuk_turu = form.yuk_turu;
        if (form.onayli) params.onayli = 'true';
        getir(params, true);
    };
    const filtreTemizle = () => { setForm({ cikis: '', varis: '', tarih: '', tonaj: '', yaricap: '300', onayli: false, yuk_turu: '' }); getir({}, false); };

    const bosDonusSayisi = useMemo(() => (sonuc?.sonuclar || []).filter((t) => t.bos_donus).length, [sonuc]);

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <h1 className="mb-1 font-baloo text-2xl font-bold text-slate-950">Taşıyıcılar</h1>
                <p className="mb-5 text-sm text-slate-500">
                    Sistemdeki tüm taşıyıcılar aşağıda listelenir. Yük türüne göre süzebilir, ayrıca çıkış ilini, varış ilini ve gidiş tarihini seçerek o gün müsait olanlara daraltabilirsiniz;
                    işi gidiş tarihinden önce <strong>çıkış ilinizde biten</strong> taşıyıcılar araçları orada boş kalacağı için <strong>boş dönüş</strong> olarak en üstte çıkar.
                    Uygun taşıyıcıya <strong>iş isteği</strong> gönderin; ilan açmanız gerekmez.
                </p>

                <form onSubmit={ara} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="grid gap-3 sm:grid-cols-3">
                        <label className="text-xs font-medium text-slate-600">Çıkış ili
                            <select required={!!konumFiltresi} className={inputSinifi} value={form.cikis} onChange={degistir('cikis')}>
                                <option value="">Seçin…</option>
                                {ILLER.map((il) => <option key={il} value={il}>{il}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-medium text-slate-600">Varış ili
                            <select required={!!konumFiltresi} className={inputSinifi} value={form.varis} onChange={degistir('varis')}>
                                <option value="">Seçin…</option>
                                {ILLER.filter((il) => il !== form.cikis).map((il) => <option key={il} value={il}>{il}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-medium text-slate-600">Gidiş tarihi
                            <input required={!!konumFiltresi} type="date" min={bugun()} className={inputSinifi} value={form.tarih} onChange={degistir('tarih')} />
                        </label>
                        <label className="text-xs font-medium text-slate-600">Yük türü
                            <select className={inputSinifi} value={form.yuk_turu} onChange={degistir('yuk_turu')}>
                                <option value="">Hepsi</option>
                                {YUK_TURLERI.map((y) => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </label>
                        <label className="text-xs font-medium text-slate-600">Yük tonajı (ton, isteğe bağlı)
                            <input type="number" min="0.1" max="100" step="0.1" placeholder="Örn: 15" className={inputSinifi} value={form.tonaj} onChange={degistir('tonaj')} />
                        </label>
                        <label className="text-xs font-medium text-slate-600">Çıkış ilinden uzaklık
                            <select className={inputSinifi} value={form.yaricap} onChange={degistir('yaricap')}>
                                {YARICAPLAR.map(([v, y]) => <option key={v} value={v}>{y}</option>)}
                            </select>
                        </label>
                        <label className="flex items-end gap-2 pb-2.5 text-sm text-slate-700">
                            <input type="checkbox" className="h-4 w-4 accent-slate-950" checked={form.onayli} onChange={degistir('onayli')} />
                            Yalnızca onaylı taşıyıcılar
                        </label>
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                        <button disabled={!hazir || yukleniyor} className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">
                            {yukleniyor ? 'Aranıyor…' : 'Filtrele'}
                        </button>
                        {filtreli && <button type="button" onClick={filtreTemizle} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100">Filtreyi temizle</button>}
                        {form.cikis && form.cikis === form.varis && <span className="text-xs text-red-600">Çıkış ve varış ili farklı olmalı.</span>}
                    </div>
                </form>

                {hata && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{hata}</p>}

                {yukleniyor && !sonuc && <p className="text-sm text-slate-500">Taşıyıcılar yükleniyor…</p>}
                {sonuc && (
                    <>
                        <div className="mb-3">
                            <p className="text-sm text-slate-700">
                                <strong>{sonuc.toplam}</strong> taşıyıcı {filtreli ? 'filtrenize uyuyor' : 'kayıtlı'}
                                {bosDonusSayisi > 0 && <> · <span className="font-medium text-emerald-700">{bosDonusSayisi} boş dönüş fırsatı</span></>}
                                {filtreli && sonuc.filtre && <span className="text-slate-500"> · {sonuc.filtre.cikis} → {sonuc.filtre.varis}, {new Date(sonuc.filtre.tarih).toLocaleDateString('tr-TR')}</span>}
                            </p>
                        </div>

                        {sonuc.sonuclar.length === 0 && (
                            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                                Bu kriterlere uyan taşıyıcı yok (yük türü süzgeci yalnızca profilinde o yük türünü belirten taşıyıcıları getirir). Uzaklığı artırmayı, tarihi değiştirmeyi veya onaylı filtresini kapatmayı deneyin; ya da filtreyi temizleyip tüm taşıyıcılara bakın.
                            </p>
                        )}

                        <ul className="space-y-3">
                            {sonuc.sonuclar.map((t) => {
                                const gitti = gonderilen[t.sirket_id];
                                return (
                                    <li key={t.sirket_id} className={`rounded-2xl border bg-white p-4 shadow-sm ${t.bos_donus ? 'border-emerald-300' : 'border-slate-200'}`}>
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="font-semibold text-slate-900">{t.ad}</p>
                                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{t.tur === 'kurumsal' ? 'Kurumsal' : 'Bireysel'}</span>
                                                    {t.onayli
                                                        ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">✓ Onaylı</span>
                                                        : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900">Onay bekliyor</span>}
                                                    {t.eve_donus && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-medium text-white">🏠 Eve dönüş</span>}
                                                    {t.bos_donus && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">🔁 Boş dönüş</span>}
                                                </div>
                                                <p className="mt-1 text-xs text-slate-600">
                                                    {t.ortalama_puan > 0 ? `⭐ ${t.ortalama_puan.toFixed(1)}` : 'Henüz puan yok'} · {t.deneyim_yili} yıl deneyim
                                                    {' · '}🚛 {t.arac.musait == null ? `${t.arac.uygun} araç` : `${t.arac.musait} müsait araç${t.arac.uygun > t.arac.musait ? ` (${t.arac.uygun} araçtan)` : ''}`}{t.arac.uygun > 0 && <> · en fazla {t.arac.en_buyuk_kapasite} ton · {t.arac.turler.join(', ')}</>}
                                                </p>
                                                {(sonuc.filtre || t.konum) && <p className="mt-1 text-xs text-slate-700">
                                                    📍 {t.konum ? <>{t.konum.sehir}{t.konum.km > 0 && <> (çıkış iline ~{t.konum.km} km)</>} <span className="text-slate-400">· {KAYNAK[t.konum.kaynak]}</span></> : 'Konum bilgisi yok'}
                                                </p>}
                                                {t.yuk_turleri?.length > 0 && <p className="mt-1 text-xs text-slate-600">📦 {t.yuk_turleri.join(', ')}</p>}
                                                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-500">
                                                    {t.sebepler.map((s) => <li key={s}>• {s}</li>)}
                                                </ul>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                {gitti
                                                    ? <span className="text-xs font-medium text-emerald-700">İstek gönderildi ✓</span>
                                                    : <button onClick={() => setIstekHedef(t)} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800">İş isteği gönder</button>}
                                                <Link to={`/tasiyicilar/${t.sirket_id}`} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100">Taşıyıcıyı incele</Link>
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="mt-4 text-[11px] text-slate-400">
                            Konumlar şehir düzeyindedir (devam eden işin varışı, son 7 gündeki araç konumu, son iş veya kayıtlı şehir). Mesafe yaklaşık karayolu uzaklığıdır. Taşıyıcıların iletişim bilgileri paylaşılmaz; isteğiniz bildirim olarak iletilir, yazışma uygulama içinden yapılır.
                        </p>
                    </>
                )}
            </main>
            {istekHedef && (
                <IstekFormu tasiyici={istekHedef} varsayilan={filtreli ? { cikis: form.cikis, varis: form.varis, tarih: form.tarih, tonaj: form.tonaj, yuk_turu: form.yuk_turu } : {}}
                    kapat={() => setIstekHedef(null)}
                    gonderildi={() => { setGonderilen((g) => ({ ...g, [istekHedef.sirket_id]: true })); setIstekHedef(null); }} />
            )}
        </div>
    );
}
