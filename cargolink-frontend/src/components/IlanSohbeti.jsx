import { useState, useEffect, useRef, useCallback } from 'react';
import { konusmalarAPI, mesajlarAPI, mesajGonderAPI, takipMesajlariAPI, takipGonderAPI } from '../api/mesajlar.api';

const MAKS = 1000;
const YENILEME_MS = 5000;

const saat = (t) =>
    new Date(t).toLocaleString('tr-TR', { timeZone:'Europe/Istanbul', year:'numeric', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const adimlar = [
    ['yukleme','Yükleme','Yüklemeyi başlat'],
    ['yolda','Yolda','Yola çıktım'],
    ['teslim_bildirimi','Teslim edildi · Taşıyıcı bildirimi','Teslim edildiğini bildir'],
];

export function YukTakibi({g,rol,bugun,mesajlar,gonder,bekle}){
    const [not,yaz]=useState('');
    const kayitlar=adimlar.map(([tip])=>mesajlar.find(m=>m.takip===tip));
    const sonraki=adimlar.find((_,i)=>!kayitlar[i]);
    const gecikme=mesajlar.findLast(m=>m.takip==='gecikme');
    const aktif=g.durum==='anlasma' && Boolean(sonraki);
    return <section className="mb-4 space-y-3 border-t pt-4">
        <h3 className="font-semibold">Yük takibi</h3>
        <ol className="grid gap-3 text-sm sm:grid-cols-3">
            {adimlar.map(([tip,ad],i)=><li key={tip} className={'border-l-2 pl-3 '+(kayitlar[i]?'border-emerald-600':'border-slate-200')}>
                <strong>{ad}</strong>
                <p className="text-slate-600">{kayitlar[i]?saat(kayitlar[i].gonderim_tarihi):'Bildirim yok'}</p>
            </li>)}
        </ol>
        {g.durum==='teslim' ? <p>İşveren teslimi onayladı.</p> :
            !sonraki && <p>İşverenin teslim onayı bekleniyor. Taşıyıcının bildirimi ödeme durumunu değiştirmez.</p>}
        {aktif && (gecikme || bugun>g.son) && <div role="status" className="break-words rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            {bugun>g.son && <p>Planlanan teslim tarihi geçti. Teslim bildirimi henüz gelmedi.</p>}
            {gecikme && <p>{saat(gecikme.gonderim_tarihi)} · {gecikme.mesaj_metni}</p>}
        </div>}
        {aktif && rol==='tasiyici' && <div className="flex flex-wrap items-center gap-3">
            {bugun>=g.bas ? <button type="button" disabled={bekle} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                onClick={()=>gonder(sonraki[0])}>{sonraki[2]}</button> : <span>Yükleme tarihi bekleniyor.</span>}
            <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={async e=>{
                e.preventDefault();
                if(await gonder('gecikme',not)) yaz('');
            }}>
                <input className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" maxLength={300} required value={not}
                    onChange={e=>yaz(e.target.value)} aria-label="Gecikme açıklaması" placeholder="Gecikme nedeni ve tahmini süre"/>
                <button disabled={bekle||!not.trim()} className="text-sm font-semibold underline disabled:opacity-50">Gecikme bildir</button>
            </form>
        </div>}
    </section>;
}

// Tek bir konuşmanın mesaj kutusu
export function Sohbet({ ilanId, karsiId, karsiAd, kapat, gorusme, rol, bugun }) {
    const gorusmeId=gorusme?.id;
    const [durum,setDurum]=useState(gorusme?.durum);
    const istek=useRef(0);
    const [mesajlar, setMesajlar] = useState([]);
    const [yukleniyor, setYukleniyor] = useState(true);
    const [metin, setMetin] = useState('');
    const [gonderiliyor, setGonderiliyor] = useState(false);
    const [hata, setHata] = useState('');
    const kutu = useRef(null);
    const sonSayi = useRef(0);

    const yukle = useCallback(async () => {
        const sira=++istek.current;
        try {
            const res = gorusmeId ? await takipMesajlariAPI(gorusmeId) : await mesajlarAPI(ilanId, karsiId);
            if(sira!==istek.current) return;
            if(gorusmeId) setDurum(res.data.durum);
            setMesajlar(res.data.veri || []);
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Mesajlar yüklenemedi.');
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId, karsiId, gorusmeId]);

    useEffect(() => {
        sonSayi.current = 0;
        void Promise.resolve().then(yukle);
        if(gorusmeId && gorusme.durum==='teslim') return;
        const zamanlayici = setInterval(() => {
            if (!document.hidden) yukle();
        }, YENILEME_MS);
        return () => clearInterval(zamanlayici);
    }, [yukle,gorusmeId,gorusme?.durum]);

    // Yalnızca yeni mesaj gelince kutuyu en alta kaydır (sayfayı değil)
    useEffect(() => {
        if (mesajlar.length !== sonSayi.current && kutu.current) {
            kutu.current.scrollTop = kutu.current.scrollHeight;
        }
        sonSayi.current = mesajlar.length;
    }, [mesajlar]);

    async function takipGonder(tip,yazi){
        if(gonderiliyor) return false;
        setGonderiliyor(true);
        try {
            await takipGonderAPI(gorusmeId,yazi,tip);
            await yukle();
            return true;
        } catch(err) {
            setHata(err.response?.data?.mesaj || 'Bildirim gönderilemedi.');
            return false;
        } finally {setGonderiliyor(false)}
    }

    const gonder = async (e) => {
        e.preventDefault();
        const temiz = metin.trim();
        if (!temiz || gonderiliyor) return;
        if(gorusmeId){
            if(await takipGonder(undefined,temiz)) setMetin('');
            return;
        }
        setGonderiliyor(true);
        try {
            const res = await mesajGonderAPI(ilanId, temiz, karsiId);
            setMesajlar((p) => [...p, res.data.veri]);
            setMetin('');
            setHata('');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Mesaj gönderilemedi.');
        } finally {
            setGonderiliyor(false);
        }
    };

    const tamam=gorusme?.durum==='teslim'||durum==='teslim';
    return (
        <div>
            {gorusmeId && !yukleniyor && <YukTakibi g={{...gorusme,durum:tamam?'teslim':gorusme.durum}}
                rol={rol} bugun={bugun} mesajlar={mesajlar} gonder={takipGonder} bekle={gonderiliyor}/>}
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-800">💬 {karsiAd}</p>
                {kapat && (
                    <button onClick={kapat} className="text-xs text-slate-800 hover:text-slate-950 hover:underline font-medium">
                        ← Konuşmalar
                    </button>
                )}
            </div>

            <div ref={kutu} className={(gorusmeId?'max-h-64':'h-72')+' overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2'}>
                {yukleniyor ? (
                    <p className="text-xs text-slate-600 text-center py-6">Yükleniyor...</p>
                ) : mesajlar.length === 0 ? (
                    <p className="text-xs text-slate-600 text-center py-6">Henüz mesaj yok. İlk mesajı siz yazın.</p>
                ) : (
                    mesajlar.map((m) => (
                        <div key={m.id} className={`flex ${m.benim ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm break-words whitespace-pre-wrap
                ${m.benim ? 'bg-slate-950 text-white rounded-br-sm' : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm'}`}>
                                {m.takip && <strong className="block">Taşıyıcı bildirimi</strong>}{m.mesaj_metni}
                                <p className={`text-[10px] mt-1 ${m.benim ? 'text-slate-200' : 'text-slate-600'}`}>
                                    {saat(m.gonderim_tarihi)}{m.benim && m.okundu ? ' · ✓ Okundu' : ''}
                                </p>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {hata && <p className="text-xs text-red-500 mt-2">{hata}</p>}

            {!tamam && <form onSubmit={gonder} className="flex gap-2 mt-3">
                <input
                    value={metin}
                    onChange={(e) => setMetin(e.target.value)}
                    maxLength={MAKS}
                    placeholder="Mesajınızı yazın..."
                    className="min-w-0 flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
                />
                <button type="submit" disabled={gonderiliyor || !metin.trim()}
                    className="bg-slate-950 enabled:hover:bg-slate-700 enabled:hover:shadow-md disabled:opacity-50 text-white text-sm px-4 py-2 rounded-xl font-medium transition-colors">
                    Gönder
                </button>
            </form>}
        </div>
    );
}

// İlan detayında gösterilen mesajlaşma kartı.
//  - isverenMi: ilanına teklif veren taşıyıcıların listesi, birine tıklanınca sohbet açılır
//  - taşıyıcı: doğrudan ilan sahibiyle sohbet
export default function IlanSohbeti({ ilanId, isverenMi = false, karsiAd = 'İlan sahibi' }) {
    const [konusmalar, setKonusmalar] = useState([]);
    const [secili, setSecili] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(isverenMi);

    const listeYukle = useCallback(async () => {
        if (!isverenMi) return;
        try {
            const res = await konusmalarAPI(ilanId);
            setKonusmalar(res.data.veri || []);
        } catch {
            /* liste yenilenemezse mevcut görünüm kalsın */
        } finally {
            setYukleniyor(false);
        }
    }, [ilanId, isverenMi]);

    useEffect(() => {
        void Promise.resolve().then(listeYukle);
        if (!isverenMi) return undefined;
        const zamanlayici = setInterval(() => { if (!document.hidden) listeYukle(); }, YENILEME_MS * 2);
        return () => clearInterval(zamanlayici);
    }, [listeYukle, isverenMi]);

    const toplamOkunmamis = konusmalar.reduce((s, k) => s + k.okunmamis, 0);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
                <h2 className="font-baloo font-bold text-lg text-gray-800">💬 Mesajlar</h2>
                {isverenMi && !secili && toplamOkunmamis > 0 && (
                    <span className="text-[11px] bg-red-700 text-white px-2 py-0.5 rounded-full font-medium">
                        {toplamOkunmamis} yeni
                    </span>
                )}
            </div>

            {!isverenMi ? (
                <Sohbet ilanId={ilanId} karsiAd={karsiAd} />
            ) : secili ? (
                <Sohbet
                    ilanId={ilanId}
                    karsiId={secili.tasiyici.id}
                    karsiAd={`${secili.tasiyici.ad} ${secili.tasiyici.soyad}`}
                    kapat={() => { setSecili(null); listeYukle(); }}
                />
            ) : yukleniyor ? (
                <p className="text-sm text-slate-600 text-center py-6">Yükleniyor...</p>
            ) : konusmalar.length === 0 ? (
                <p className="text-sm text-slate-600 text-center py-6">Teklif veren taşıyıcı olunca burada mesajlaşabilirsiniz.</p>
            ) : (
                <div className="space-y-2">
                    {konusmalar.map((k) => (
                        <button key={k.tasiyici.id} onClick={() => setSecili(k)}
                            className="w-full text-left flex items-center justify-between gap-3 p-3 bg-slate-50 hover:bg-slate-200 hover:border-slate-500 border border-slate-200 rounded-xl transition-colors">
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-gray-800">{k.tasiyici.ad} {k.tasiyici.soyad}</p>
                                <p className="text-xs text-slate-600 truncate">{k.son_mesaj || 'Henüz mesaj yok'}</p>
                            </div>
                            {k.okunmamis > 0 && (
                                <span className="flex-shrink-0 text-[11px] bg-red-700 text-white px-2 py-0.5 rounded-full font-medium">
                                    {k.okunmamis}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
