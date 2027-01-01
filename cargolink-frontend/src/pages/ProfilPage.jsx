import { useEffect, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Navbar from '../components/Navbar';
import { profilGetirAPI, profilGuncelleAPI } from '../api/profil.api';
import { alanHatalari, kisiselBilgiler, profilDurumu, profilReducer } from './profilDuzenleme';

const alanlar = [
    ['ad', 'Ad', 'given-name'],
    ['soyad', 'Soyad', 'family-name'],
    ['telefon', 'Telefon', 'tel'],
];
const kart = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7';
const baslik = 'font-baloo text-xl font-bold text-slate-950';
const dugme = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60';
const ikincil = dugme + ' border border-slate-300 bg-white text-slate-800 hover:bg-slate-50';
const birincil = dugme + ' bg-slate-950 text-white hover:bg-slate-800';
const etiket = 'mb-1 block text-sm text-slate-600';

function PanelBaglantilari({profil}) {
    const tasiyici = profil.rol === 'tasiyici';
    const linkler = tasiyici ? [
        ['/tasiyici','Şirketim ve filom'],
        ['/tasiyici?sayfa=gorusmeler','Görüşmeler'],
        ['/tasiyici?sayfa=gecmis','Taşıma geçmişi'],
    ] : [
        ['/isveren','Taşıyıcı ve araç bul'],
        ['/isveren?sayfa=taleplerim','Taleplerim'],
        ['/isveren?sayfa=gorusmeler','Görüşmeler'],
        ['/isveren?sayfa=yardim','Yardım'],
    ];
    return <aside className={kart}>
        <h2 className={baslik}>{tasiyici ? 'Taşıyıcı paneli' : 'İşveren paneli'}</h2>
        {tasiyici && profil.sirket && <div className="mt-4 break-words border-l-2 border-slate-300 pl-3">
            <p className="font-semibold">{profil.sirket.ad}</p>
            <p className="mt-1 text-sm text-slate-600">{profil.sirket.aracSayisi} kayıtlı araç</p>
        </div>}
        {tasiyici && <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Şirket bilgilerinizi, araçlarınızı ve belgelerinizi “Şirketim ve filom” bölümünden yönetebilirsiniz.
        </p>}
        <nav aria-label="Panel bağlantıları" className="mt-4 divide-y divide-slate-100 border-t border-slate-200">
            {linkler.map(([yol,ad])=><Link key={yol} to={yol}
                className="flex min-h-12 items-center justify-between gap-3 py-3 text-sm font-medium text-slate-800 hover:underline">
                {ad}<span className="text-lg text-slate-500" aria-hidden="true">→</span>
            </Link>)}
        </nav>
    </aside>;
}

export function ProfilIcerigi({durum, gonder, kaydet, children}) {
    const {profil, taslak, bilgi, hata, hatalar, kaydediliyor} = durum;
    const harfler = (profil.ad.charAt(0)+profil.soyad.charAt(0)).toLocaleUpperCase('tr-TR');
    return <main className="mx-auto max-w-5xl px-4 py-6 text-slate-900 sm:px-6 sm:py-10">
        <header className="flex min-w-0 items-center gap-4 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 p-5 text-white sm:gap-6 sm:p-8">
            <div aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-slate-100 font-baloo text-xl font-bold text-slate-900 sm:h-20 sm:w-20 sm:text-3xl">{harfler}</div>
            <div className="min-w-0">
                <p className="text-sm text-slate-300">Profilim · {profil.rol==='isveren'?'İşveren':'Taşıyıcı'}</p>
                <h1 className="mt-1 break-words font-baloo text-2xl font-bold leading-tight sm:text-3xl">{profil.ad} {profil.soyad}</h1>
            </div>
        </header>
        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
            <section className={kart} aria-labelledby="kisisel-baslik">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <h2 id="kisisel-baslik" className={baslik}>Kişisel bilgiler</h2>
                    {!taslak && <button type="button" className={ikincil} onClick={()=>gonder({tip:'duzenle'})}>Düzenle</button>}
                </div>
                {bilgi && <p role="status" className="mb-4 rounded-lg bg-slate-100 p-3 text-sm">{bilgi}</p>}
                <form noValidate onSubmit={kaydet}>
                    <div className="grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2">
                        {alanlar.map(([alan,ad,autoComplete])=><div key={alan} className="min-w-0">
                            {taslak ? <>
                                <label className={etiket} htmlFor={alan}>{ad}</label>
                                <input id={alan} name={alan} type={alan==='telefon'?'tel':'text'} required autoComplete={autoComplete}
                                    value={taslak[alan]} disabled={kaydediliyor}
                                    onChange={e=>gonder({tip:'degistir',alan,deger:e.target.value})}
                                    aria-invalid={Boolean(hatalar[alan])} aria-describedby={hatalar[alan]?alan+'-hata':undefined}
                                    className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-base focus:border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 aria-invalid:border-red-600"/>
                                {hatalar[alan] && <p role="alert" id={alan+'-hata'} className="mt-1 text-sm text-red-700">{hatalar[alan]}</p>}
                            </> : <dl><dt className={etiket}>{ad}</dt><dd className="break-words font-medium">{profil[alan]}</dd></dl>}
                        </div>)}
                        <dl className="min-w-0">
                            <dt className={etiket}>E-posta</dt>
                            <dd className="break-all font-medium">{profil.email}</dd>
                            <dd className="mt-1 text-sm text-slate-600">E-posta adresi değiştirilemez.</dd>
                        </dl>
                    </div>
                    {hata && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{hata}</p>}
                    {taslak && <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
                        <button type="button" className={ikincil} disabled={kaydediliyor} onClick={()=>gonder({tip:'iptal'})}>İptal</button>
                        <button type="submit" className={birincil} disabled={kaydediliyor}>{kaydediliyor?'Kaydediliyor…':'Kaydet'}</button>
                    </div>}
                </form>
            </section>
            {children ?? <PanelBaglantilari profil={profil}/>}
        </div>
    </main>;
}

function ProfilFormu({ilkProfil}) {
    const {kullanici,girisYap}=useAuth();
    const [durum,gonder]=useReducer(profilReducer,ilkProfil,profilDurumu);

    async function kaydet(e){
        e.preventDefault();
        if(!durum.taslak||durum.kaydediliyor) return;
        const hatalar=alanHatalari(durum.taslak);
        const ilkHata=Object.keys(hatalar)[0];
        if(ilkHata){
            gonder({tip:'gecersiz',hatalar});
            e.currentTarget.elements.namedItem(ilkHata)?.focus();
            return;
        }
        const token=localStorage.getItem('token');
        gonder({tip:'kaydet'});
        try {
            const {data}=await profilGuncelleAPI(kisiselBilgiler(durum.taslak));
            const profil=data.veri;
            if(token && token===localStorage.getItem('token') && kullanici.id===profil.id){
                girisYap(token,{...kullanici,...kisiselBilgiler(profil)});
            }
            gonder({tip:'basarili',profil});
        } catch(err){
            gonder({tip:'hata',mesaj:err.response?.data?.mesaj || 'Bilgiler kaydedilemedi. Tekrar deneyin.'});
        }
    }
    return <ProfilIcerigi durum={durum} gonder={gonder} kaydet={kaydet}/>;
}

export default function ProfilPage(){
    const [profil,setProfil]=useState(null);
    const [hata,setHata]=useState('');
    const [deneme,tekrar]=useState(0);
    useEffect(()=>{
        let aktif=true;
        profilGetirAPI().then(({data})=>{if(aktif) setProfil(data.veri)})
            .catch(err=>{if(aktif) setHata(err.response?.data?.mesaj || 'Profil bilgileri yüklenemedi.')});
        return ()=>{aktif=false};
    },[deneme]);
    return <div className="min-h-screen bg-slate-50">
        <Navbar/>
        {profil ? <ProfilFormu ilkProfil={profil}/> :
            <main className="mx-auto max-w-5xl space-y-4 px-4 py-10">
                {hata ? <>
                    <p role="alert" className="text-red-800">{hata}</p>
                    <button className={ikincil} onClick={()=>{setHata('');tekrar(n=>n+1)}}>Tekrar dene</button>
                </> : <p role="status">Profil yükleniyor…</p>}
            </main>}
    </div>;
}
