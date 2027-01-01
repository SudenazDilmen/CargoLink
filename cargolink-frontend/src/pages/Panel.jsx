import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Sohbet } from '../components/IlanSohbeti';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const YerelGorusme = import.meta.env.DEV && import.meta.env.MODE==='development' && import.meta.hot &&
    typeof window!=='undefined' && /^http:\/\/localhost:517[34]$/.test(window.location.origin)
    ? lazy(()=>import('../../dev/YerelGorusme.jsx')) : null;

const button = 'rounded-lg bg-slate-950 px-5 py-2.5 font-semibold text-white hover:bg-slate-700 disabled:opacity-50';
const link = 'font-semibold text-cargo-700 underline underline-offset-4';
const grid = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';
const heading = 'font-baloo text-2xl font-bold text-slate-950';
const tip = t => t.replaceAll('_',' ').replace('Tir','Tır');
const tarih = d => d.split('-').reverse().join('.');
const yeni = () => ({plaka:'',tur:'',sehir:'',ton:'',ozellik:'',fotograflar:[]});
const hata = e => e.response?.data?.mesaj || (e.response?.status===413 ? 'Toplam dosya boyutunu 23 MB altında tutun.' : e.response ? 'İşlem tamamlanamadı.' : e.message);

function Alan({label, options, ...props}) {
    const ortak = {required:true, className:'block mt-1.5 rounded-lg border border-slate-300 bg-white p-3 w-full text-slate-950 font-normal',...props};
    return <label className="block text-sm font-medium text-slate-700">{label}
        {options ? <select {...ortak}><option value="">Seçin</option>
            {options.map(t=><option key={t} value={t}>{tip(t)}</option>)}
        </select> : <input {...ortak}/>}
    </label>;
}

function oku(file) {
    return new Promise((resolve,reject)=>{
        if(file.size>3*1024*1024) return reject(new Error('Her dosya en fazla 3 MB olabilir.'));
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(new Error('Dosya okunamadı.'));
        reader.readAsDataURL(file);
    });
}

function Dosyalar({belge=false, items, change, mesaj}) {
    const [okuyor,setOkuyor]=useState(false);
    async function ekle(e){
        const files=Array.from(e.target.files);
        e.target.value='';
        setOkuyor(true);
        try {
            const values=await Promise.all(files.map(async f=>belge?{ad:f.name,veri:await oku(f)}:await oku(f)));
            change([...items,...values]);
        } catch(err){mesaj(hata(err))}
        finally {setOkuyor(false)}
    }
    return <div className="space-y-3">
        <Alan label={(belge?'Özel belgeler · PDF veya görsel':'Araç fotoğrafları')+' · dosya başına 3 MB'}
            type="file" multiple required={false} disabled={okuyor} onChange={ekle}
            accept={'image/png,image/jpeg,image/webp'+(belge?',application/pdf':'')}/>
        <div className="flex flex-wrap gap-4">
            {items.map((item,i)=><div key={i} className="grid gap-1 break-all">
                {belge?<a download={item.ad} href={item.veri}>{item.ad}</a>:<img className="h-24 rounded-lg" src={item} alt={'Araç '+(i+1)}/>}
                <button type="button" className={link} onClick={()=>change(items.filter((_,j)=>i!==j))}>Kaldır</button>
            </div>)}
        </div>
    </div>;
}

function Filo({secenek,mesaj}) {
    const [s,set]=useState(null);
    const [adet,say]=useState(1);
    useEffect(()=>{
        api.get('/filo/sirket').then(({data})=>{
            if(!data.araclar.length) data.araclar=[yeni()];
            say(data.araclar.length);
            set(data);
        }).catch(e=>mesaj(hata(e)));
    },[mesaj]);
    if(!s) return null;
    function duzenle(i,key,value) {
        set(old=>({...old,araclar:old.araclar.map((a,j)=>i===j?{...a,[key]:value}:a)}));
    }
    async function kaydet(e){
        e.preventDefault();
        if(Number(adet)!==s.araclar.length) return mesaj('Önce araç sayısını uygulayın.');
        try {
            await api.put('/filo/sirket',s);
            mesaj('Şirket ve filo kaydedildi.');
        } catch(err){mesaj(hata(err))}
    }
    return <form onSubmit={kaydet} className="space-y-6">
        <h1 className={heading}>Şirket profili</h1>
        <p className="text-slate-600">Araç sayısını girip “Araçları düzenle”ye basın. Kaydettiğiniz şirket ve araçlar işverenlere görünür.</p>
        <Alan label="Şirket adı" maxLength={120} value={s.ad} onChange={e=>set({...s,ad:e.target.value})}/>
        <label className="block text-sm font-medium">Hakkımızda ve hizmetler
            <textarea className="mt-2 w-full rounded-lg border border-slate-300 p-3" required rows={4} maxLength={2000}
                value={s.tanitim} onChange={e=>set({...s,tanitim:e.target.value})}/>
        </label>
        <Dosyalar belge items={s.belgeler} change={belgeler=>set(old=>({...old,belgeler}))} mesaj={mesaj}/>
        <div className="flex flex-wrap items-end gap-4">
            <Alan type="number" min="1" label="Tır / araç sayısı" value={adet} onChange={e=>say(e.target.value)}/>
            <button className={button} type="button" onClick={()=>{
                const n=Number(adet);
                if(!Number.isSafeInteger(n)||n<1||n>1000) return mesaj('1–1000 arasında bir sayı girin.');
                if(n<s.araclar.length && !window.confirm('Son araçlar listeden çıkarılsın mı?')) return;
                set({...s,araclar:Array.from({length:n},(_,i)=>s.araclar[i]||yeni())});
            }}>Araçları düzenle</button>
        </div>
        {s.araclar.map((a,i)=>{
            const alan=k=>({value:a[k],onChange:e=>duzenle(i,k,e.target.value)});
            return <section key={i} className="space-y-4 border-t border-slate-200 pt-5">
                <h2 className={heading}>{i+1}. araç</h2>
                <div className={grid}>
                    <Alan label="Plaka" {...alan('plaka')}/>
                    <Alan label="Araç türü" options={secenek.turler} {...alan('tur')}/>
                    <Alan label="Kapasite (ton)" type="number" min=".01" max="100" step=".01" {...alan('ton')}/>
                    <Alan label="Şu an bulunduğu il" options={secenek.sehirler} {...alan('sehir')}/>
                    <Alan label="Özellikler ve uygun yükler" maxLength={500} {...alan('ozellik')}/>
                </div>
                <Dosyalar items={a.fotograflar} change={v=>duzenle(i,'fotograflar',v)} mesaj={mesaj}/>
            </section>;
        })}
        <button className={button}>Şirketi ve filoyu kaydet</button>
    </form>;
}

function FiyatTalebi({arac, sirket, secenek, mesaj, ac}) {
    const [acik, goster] = useState(false);
    if (!acik) return <button className={button} onClick={()=>goster(true)}>Fiyat sor</button>;
    return <TalepFormu arac={arac} sirket={sirket} secenek={secenek} mesaj={mesaj} ac={ac} kapat={()=>goster(false)}/>;
}

export function TalepFormu({arac, sirket, secenek, mesaj, ac, kapat}) {
    const [gidis, tarihSec] = useState('');
    const [foto, sec] = useState(null);
    const [mesgul, bekle] = useState(false);

    async function fotografSec(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        bekle(true);
        sec(null);
        try {
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                throw new Error('JPEG, PNG veya WebP fotoğrafı seçin.');
            }
            const veri = await oku(file);
            const image = new Image();
            image.src = veri;
            await image.decode().catch(() => { throw new Error('Fotoğraf açılamadı.'); });
            sec(veri);
        } catch (err) { mesaj(hata(err)); }
        finally { bekle(false); }
    }

    async function gonder(e) {
        e.preventDefault();
        if (mesgul) return;
        const talep = Object.fromEntries(new FormData(e.currentTarget));
        if (talep.tur !== arac.tur) return mesaj('İhtiyacınıza uygun türde bir araç seçin.');
        bekle(true);
        try {
            const {data} = await api.post('/filo/gorusme', {
                ...talep, son: talep.son || talep.bas, sahip: arac.sahip, plaka: arac.plaka, yukFotografi: foto,
            });
            kapat();
            ac(data.id);
            mesaj('Fiyat talebi gönderildi.');
        } catch (err) { mesaj(hata(err)); }
        finally { bekle(false); }
    }

    return <form autoComplete="off" className="min-w-0 basis-full rounded-xl bg-slate-50 p-5" onSubmit={gonder}>
        <fieldset disabled={mesgul} className="min-w-0 space-y-4">
        <legend className="font-baloo text-xl font-bold">{sirket} · {arac.plaka} için fiyat talebi</legend>
        <p className="text-sm text-slate-600">Yalnızca bu forma girdiğiniz bilgiler seçtiğiniz şirketle paylaşılır.</p>
        <div className={grid}>
            <Alan label="Çıkış ili" name="cikis" options={secenek.sehirler}/>
            <Alan label="Varış ili" name="varis" options={secenek.sehirler}/>
            <Alan label="İhtiyaç duyulan araç türü" name="tur" options={secenek.turler}/>
            <Alan label="Gidiş tarihi" name="bas" type="date" min={secenek.bugun} onChange={e=>tarihSec(e.target.value)}/>
            <Alan label="Teslim tarihi (boşsa aynı gün)" name="son" type="date" required={false} min={gidis||secenek.bugun}/>
            <Alan label="Yük miktarı (ton)" type="number" name="ton" min="0.01" step="0.01" max={arac.ton}/>
        </div>
        <Alan label="Yük türü" name="yuk" maxLength={100} placeholder="Örneğin paletli seramik"/>
        <label className="block text-sm font-medium text-slate-700">Kısa açıklama (isteğe bağlı)
            <textarea name="aciklama" maxLength={300} rows={3} placeholder="Ambalaj, istifleme ve taşıma koşulları"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal"/>
        </label>
        <Alan type="file" label="Yük fotoğrafı (isteğe bağlı) · JPEG, PNG veya WebP · en fazla 3 MB"
            accept="image/jpeg,image/png,image/webp" required={false} onChange={fotografSec}/>
        {foto && <div className="flex flex-wrap items-center gap-4">
            <img className="max-h-48 rounded-lg" src={foto} alt="Yük fotoğrafı önizlemesi"/>
            <button type="button" className={link} onClick={()=>sec(null)}>Fotoğrafı kaldır</button>
        </div>}
        <div className="flex flex-wrap gap-4">
            <button type="submit" className={button}>Fiyat talebini gönder</button>
            <button type="button" className={link} onClick={kapat}>Vazgeç</button>
        </div>
        </fieldset>
    </form>;
}

function Sirketler({secenek,mesaj,ac}) {
    const [sonuc,set]=useState(null);
    const [aranan,setAranan]=useState(false);
    const [bas,tarihSec]=useState('');
    async function listele(params){
        try {
            const {data}=await api.get('/filo/sirketler',{params});
            set({data,params});
        } catch(e){mesaj(hata(e))}
    }
    useEffect(()=>{
        if(aranan) return;
        let aktif=true;
        api.get('/filo/sirketler').then(({data})=>{if(aktif)set(old=>old||{data})}).catch(e=>mesaj(hata(e)));
        return ()=>{aktif=false};
    },[mesaj,aranan]);
    return <>
        <h1 className={heading}>Taşıyıcı ve Araç Bul</h1>
        <form className="my-5 space-y-4" onChange={()=>{setAranan(true);set(null)}} onSubmit={e=>{
            e.preventDefault();
            listele(Object.fromEntries(new FormData(e.currentTarget)));
        }}>
            <div className={grid}>
                <Alan label="Çıkış ili" name="cikis" options={secenek.sehirler}/>
                <Alan label="Varış ili" name="varis" options={secenek.sehirler}/>
                <Alan label="Araç türü" name="tur" options={secenek.turler}/>
                <Alan label="En erken yükleme" type="date" name="bas" min={secenek.bugun} onChange={e=>tarihSec(e.target.value)}/>
                <Alan label="Son teslim" type="date" name="son" min={bas||secenek.bugun}/>
                <Alan label="Yük ağırlığı (ton)" name="ton" type="number" min=".01" max="100" step=".01"/>
            </div>
            <Alan label="Yük türü ve taşıma koşulları" name="yuk" maxLength={500} placeholder="Örneğin paletli gıda, soğuk zincir"/>
            <div className="flex gap-5">
                <button className={button}>Uygun araçları ara</button>
                <button type="reset" className={link} onClick={()=>{tarihSec('');listele()}}>Tüm şirketler</button>
            </div>
        </form>
        {sonuc && <p className="text-slate-600">{sonuc.data.length} şirket · İşveren puanına göre sıralı
            {!sonuc.params && ' · Fiyat istemek için arama yapın.'}</p>}
        {sonuc?.data.map(s=><article key={s.id} className="mt-6 border-t border-slate-300 py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className={heading}>{s.ad}</h2>
                <span>{s.oy?'★ '+s.puan.toFixed(1)+' ('+s.oy+' değerlendirme)':'Henüz puan yok'} · {s.adet} araç</span>
            </div>
            <p className="my-3 whitespace-pre-line break-words text-slate-600">{s.tanitim}</p>
            {s.araclar.map(a=><div key={a.plaka} className="flex flex-wrap items-center justify-between gap-4 border-t py-4">
                <div className="min-w-0 flex-1 basis-64">
                    <strong>{tip(a.tur)} · {a.ton} ton · {a.plaka}</strong>
                    <p className="break-words">{a.ozellik}</p>
                    <p className="text-sm text-slate-600">Kayıtlı konum · {a.sehir}</p>
                    {a.ilk && <p className="font-semibold text-emerald-800">{sonuc.params.cikis} · {tarih(a.ilk)} itibarıyla uygun</p>}
                    <div className="mt-2 flex gap-2 overflow-auto">{a.fotograflar.map((f,i)=><img key={i} src={f} alt={a.plaka} className="h-36 rounded-lg"/>)}</div>
                </div>
                {sonuc.params && <FiyatTalebi arac={a} sirket={s.ad} secenek={secenek} mesaj={mesaj} ac={ac}/>}
            </div>)}
        </article>)}
    </>;
}

const durumlar = {anlasma:'Anlaşma sağlandı',teslim:'Teslim edildi',tamamlandi:'Tamamlandı',kapali:'Görüşme kapandı'};
const suresiDoldu = (g, bugun) => (g.sabitGidis ? g.bas : g.son) < bugun;
const gorusmeYolu = (id,rol='isveren') => '/'+rol+'?sayfa=gorusmeler#'+id;

export function TestHavuzu({g,rol,bugun,yanit,yerelOrnek=false}){
    const [beklemede,setBeklemede]=useState(false);
    if(!['anlasma','teslim'].includes(g.durum)) return null;
    const havuz=Boolean(g.testHavuzTarihi);
    const tamam=Boolean(g.testAktarimTarihi);
    const tutar=havuz?Number(g.testTutar):g.fiyatlar.at(-1)?.fiyat;
    const bedel=tutar?.toLocaleString('tr-TR',{minimumFractionDigits:2})+' ₺';
    const durum=tamam ? bedel+' için taşıyıcıya ödeme simülasyonu tamamlandı.' :
        havuz ? bedel+' sanal havuzda teslim onayını bekliyor.' :
        g.durum==='teslim' ? 'Bu teslimatta test ödemesi yapılmadı.' :
        'Test ödemesi başlatılmadı.';
    async function uygula(islem){
        if(beklemede) return;
        setBeklemede(true);
        try {await yanit(g,islem,islem==='teslim'?havuz:undefined)}
        finally {setBeklemede(false)}
    }
    if(!yanit) return <p className="max-w-sm text-sm text-slate-600">TEST / SİMÜLASYON · {durum}</p>;
    return <section className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-bold text-slate-800">TEST / SİMÜLASYON</h3>
        <p role="status">{durum}</p>
        <p className="text-sm text-slate-600">Gerçek para alınmaz, tutulmaz veya aktarılmaz.</p>
        {rol==='isveren' && g.durum==='anlasma' && <>
            <div className="flex flex-wrap items-center gap-4">
                {!havuz && tutar>0 && <button disabled={beklemede} className={button} onClick={()=>uygula('test_baslat')}>
                    Test ödemesini başlat · {bedel}
                </button>}
                {g.bas<=bugun && (!yerelOrnek || havuz) && <button disabled={beklemede} className={havuz?button:link} onClick={()=>uygula('teslim')}>
                    {havuz?'Sorunsuz teslim aldım · Test ödemesini tamamla':'Test ödemesi olmadan teslim aldım'}
                </button>}
            </div>
            {g.bas>bugun && <p className="text-sm">Teslim onayı {tarih(g.bas)} tarihinde açılır.</p>}
        </>}
    </section>;
}

export function TalepListesi({rows,gecmis,bugun}){
    const liste=gecmis ? rows.filter(g=>g.durum==='teslim'||g.durum==='tamamlandi') : rows;
    return <>
        <h1 className={heading}>{gecmis?'Taşıma Geçmişi':'Taleplerim'}</h1>
        {!liste.length && <p className="mt-5">{gecmis?'Henüz tamamladığınız bir taşıma yok.':'Henüz fiyat talebi göndermediniz.'}</p>}
        {liste.map(g=>{
            const arsiv=gecmis && g.durum==='tamamlandi';
            const son=g.fiyatlar?.at(-1);
            const bedel=arsiv?g.bedel:son?.fiyat;
            const durum=durumlar[g.durum] || (suresiDoldu(g,bugun)?'Süresi doldu':
                son?.rol==='tasiyici'?'Yanıtınızı bekliyor':'Taşıyıcıdan yanıt bekleniyor');
            return <article key={g.id} className="flex flex-wrap items-center justify-between gap-5 border-b py-6">
                <div className="min-w-0 space-y-1 break-words">
                    <h2 className="text-lg font-bold">{g.cikis} → {g.varis}</h2>
                    {!arsiv && <p>{!gecmis && g.ad+' · '}{tip(g.tur)} · {g.plaka}</p>}
                    <p>{g.yuk} · {g.ton} ton</p>
                    <p className="text-sm text-slate-600">{arsiv?'Tamamlanma · ':tarih(g.bas)+' – '}{tarih(g.son)}</p>
                </div>
                <div className="space-y-2">
                    <strong>{durum}</strong>
                    {bedel!=null && <p>{bedel.toLocaleString('tr-TR')} ₺ {g.puan && ' · ★ '+g.puan+'/5'}</p>}
                    {!arsiv && <TestHavuzu g={g}/>}
                    {!arsiv && <Link className={'block '+link} to={gorusmeYolu(g.id,gecmis?'tasiyici':'isveren')}>Görüşmeyi aç</Link>}
                </div>
            </article>;
        })}
    </>;
}

function Yardim(){
    return <>
        <h1 className={heading}>Yardım</h1>
        {[
            ['Nasıl fiyat isterim?', 'Taşıyıcı ve Araç Bul bölümünde arama yapın. Uygun aracın yanındaki “Fiyat sor” ile şirkete özel formu açın. Arama bilgileri bu forma aktarılmaz.'],
            ['Araç neden uygun görünmüyor?', 'Arama bir tarih aralığını kapsar. Talepte ise araç tam gidiş gününde çıkış ilinde olmalıdır. Araç türünü ve tonajı da kontrol edin.'],
            ['Yük fotoğrafını kim görür?', 'Fotoğraf yalnızca ilgili görüşmede paylaşılır. En fazla 3 MB boyutunda JPEG, PNG veya WebP ekleyebilirsiniz.'],
            ['Fiyatı nasıl görüşürüm?', 'Taleplerim üzerinden görüşmeyi açın. Taşıyıcı fiyat verdiğinde karşı fiyat gönderebilir veya son fiyatı kabul edebilirsiniz.'],
            ['Test ödemesi nasıl çalışır?', 'Fiyat anlaşmasından sonra görüşmede test ödemesi başlatabilirsiniz. Anlaşılan tutar sanal havuzda bekler. Sorunsuz teslimi onayladığınızda taşıyıcıya ödeme simüle edilir. Gerçek para hareketi olmaz.'],
            ['Teslimatı nasıl kaydederim?', 'Yükü sorunsuz teslim aldığınızda görüşmeden onaylayın. Test ödemesi başlatmadan da teslimi kaydedebilirsiniz. Teslimden sonra ödeme simülasyonu başlatılamaz. Taleplerim üzerinden görüşmeye dönüp şirkete puan verebilirsiniz.'],
        ].map(([soru,cevap])=><details key={soru} className="max-w-3xl border-b py-5">
            <summary className="cursor-pointer font-semibold">{soru}</summary>
            <p className="mt-3 leading-relaxed text-slate-600">{cevap}</p>
        </details>)}
    </>;
}

export function YukBilgileri({g}){
    return <>
        <p>{g.sabitGidis?'Gidiş · ':''}{tarih(g.bas)} – {tarih(g.son)} · {tip(g.tur)} · {g.plaka}</p>
        <p className="break-words">{g.ton} ton · {g.yuk}</p>
        {g.aciklama && <p className="whitespace-pre-line break-words text-slate-700">{g.aciklama}</p>}
        {g.yukFotografi && <details open className="space-y-2">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">Yük fotoğrafı</summary>
            <img loading="lazy" src={g.yukFotografi} alt={g.yuk + ' yük fotoğrafı'}
                className="max-h-[60vh] max-w-full rounded-lg object-contain"/>
        </details>}
    </>;
}

function Gorusmeler({rol,mesaj,secenek,sayfa}){
    const [rows,set]=useState(null);
    const kaynak=sayfa==='gecmis'?'/filo/gecmis':'/filo/gorusme';
    const {hash,search}=useLocation();
    const {kullanici}=useAuth();
    const hazir=rows!==null;
    useEffect(()=>{
        if(hazir && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    },[hazir,hash,sayfa]);
    async function yenile(){
        try {set((await api.get(kaynak)).data)}
        catch(e){mesaj(hata(e))}
    }
    useEffect(()=>{
        api.get(kaynak).then(r=>set(r.data)).catch(e=>mesaj(hata(e)));
    },[mesaj,kaynak]);
    async function yanit(g,islem,deger){
        try {
            await api.patch('/filo/gorusme/'+g.id,{islem,deger,sira:g.fiyatlar.length});
            await yenile();
        } catch(e){mesaj(hata(e))}
    }
    if(!rows) return <p>Kayıtlar yükleniyor…</p>;
    if(sayfa==='taleplerim'||sayfa==='gecmis')
        return <TalepListesi rows={rows} gecmis={sayfa==='gecmis'} bugun={secenek.bugun}/>;
    return <>
        <div className="flex justify-between"><h1 className={heading}>Fiyat görüşmeleri</h1>
            <button className={link} onClick={yenile}>Yenile</button></div>
        {YerelGorusme && rol==='isveren' ?
            <Suspense fallback={null}>
                <YerelGorusme key={kullanici.id} hazirla={new URLSearchParams(search).get('ornek')==='test'}
                    bugun={secenek.bugun} Havuz={TestHavuzu} Yuk={YukBilgileri} mesaj={mesaj} bos={!rows.length}/>
            </Suspense> :
            !rows.length && <p className="mt-5">Henüz fiyat talebi yok.</p>}
        {rows?.map(g=>{
            const son=g.fiyatlar.at(-1);
            const sira=son?son.rol!==rol:rol==='tasiyici';
            return <article id={g.id} key={g.id} className="scroll-mt-40 space-y-3 border-b py-6 target:bg-slate-50">
                <h2 className="text-lg font-bold">{g.ad} · {g.cikis} → {g.varis}</h2>
                <YukBilgileri g={g}/>
                {g.fiyatlar.map((f,i)=><p key={i} className="border-l-2 border-slate-300 pl-3">
                    {f.rol===rol?'Siz':rol==='isveren'?g.ad:'Yük sahibi'} · {f.fiyat.toLocaleString('tr-TR')} ₺</p>)}
                {g.durum==='acik'?<>
                    {suresiDoldu(g,secenek.bugun)?<p>Süresi doldu</p>:sira?
                        <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{
                            e.preventDefault();
                            yanit(g,'fiyat',Number(e.currentTarget.elements.tutar.value));
                        }}>
                            <Alan label="Taşıma ücreti (₺)" type="number" name="tutar" min=".01" step=".01"/>
                            <button className={button}>{son?'Karşı fiyat gönder':'Fiyat gönder'}</button>
                            {son && <button type="button" className={link} onClick={()=>yanit(g,'kabul')}>Son fiyatı kabul et</button>}
                        </form>:<p>Yanıt bekleniyor</p>}
                    <button className={link} onClick={()=>yanit(g,'kapat')}>Görüşmeyi kapat</button>
                </>:<strong className="block">{durumlar[g.durum]}</strong>}
                {['anlasma','teslim'].includes(g.durum) && <Sohbet gorusme={g} rol={rol} bugun={secenek.bugun} karsiAd="Taşıma mesajları"/>}
                <TestHavuzu g={g} rol={rol} bugun={secenek.bugun} yanit={yanit}/>
                {g.puan?<p>★ {g.puan}/5</p>:rol==='isveren' && g.durum==='teslim' &&
                    <div>Şirkete puan ver {[1,2,3,4,5].map(n=><button className="p-3 underline" key={n} onClick={()=>yanit(g,'puan',n)}>{n}</button>)}</div>}
            </article>;
        })}
    </>;
}

export default function Panel(){
    const {kullanici:{rol}}=useAuth();
    const [params]=useSearchParams();
    const navigate=useNavigate();
    const tasiyici=rol==='tasiyici';
    const bolum=params.get('sayfa');
    const sayfa=tasiyici ? (['gorusmeler','gecmis'].includes(bolum)?bolum:'filo') :
        ['taleplerim','gorusmeler','yardim'].includes(bolum)?bolum:null;
    const [bilgi,mesaj]=useState('');
    const [secenek,set]=useState(null);
    useEffect(()=>{api.get('/filo/secenekler').then(r=>set(r.data)).catch(e=>mesaj(hata(e)))},[]);
    useEffect(()=>{window.scrollTo(0,0)},[sayfa]);
    return <><Navbar/>
        <main className="mx-auto max-w-6xl px-5 py-8 text-slate-800">
            {import.meta.env.DEV && typeof window!=='undefined' && window.localStorage?.getItem('token')?.startsWith('yerel-') &&
                <p className="mb-5 text-sm text-amber-800">Yerel geliştirme oturumu · Belge doğrulaması yapılmadı. Kaydettiğiniz değişiklikler mevcut hesabınıza yazılır.</p>}
            {tasiyici && <nav className="mb-7 flex flex-wrap gap-x-6 gap-y-2 border-b">
                {[['filo','Şirketim ve filom'],['gorusmeler','Görüşmeler'],['gecmis','Taşıma Geçmişi']].map(([key,t])=>
                    <Link key={key} className={'pb-3 font-semibold '+(sayfa===key?'border-b-2 border-slate-950':'text-slate-500')}
                        to={key==='filo'?'/tasiyici':'/tasiyici?sayfa='+key} onClick={()=>mesaj('')}>{t}</Link>)}
            </nav>}
            {bilgi && <button role="status" className="fixed bottom-5 right-5 z-50 max-w-xs rounded-lg bg-slate-900 p-4 text-white" onClick={()=>mesaj('')}>{bilgi} ×</button>}
            {secenek && tasiyici && <div hidden={sayfa!=='filo'}><Filo secenek={secenek} mesaj={mesaj}/></div>}
            {secenek && !tasiyici && <div hidden={Boolean(sayfa)}>
                <Sirketler secenek={secenek} mesaj={mesaj} ac={id=>navigate(gorusmeYolu(id))}/>
            </div>}
            {sayfa==='yardim' && <Yardim/>}
            {secenek && ['taleplerim','gecmis','gorusmeler'].includes(sayfa) &&
                <Gorusmeler key={sayfa} rol={rol} mesaj={mesaj} secenek={secenek} sayfa={sayfa}/>}
        </main>
    </>;
}
