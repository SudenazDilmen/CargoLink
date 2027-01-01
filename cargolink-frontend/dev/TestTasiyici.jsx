import {useEffect, useReducer, useRef, useState} from 'react';
import {ornek} from './ornekApi';
import {YukTakibi} from '../src/components/IlanSohbeti';
import {TestHavuzu, YukBilgileri} from '../src/pages/Panel';
import {ProfilIcerigi} from '../src/pages/ProfilPage';
import {profilDurumu, profilReducer, alanHatalari, kisiselBilgiler} from '../src/pages/profilDuzenleme';

const profil={ad:'Test',soyad:'Taşıyıcı',rol:'tasiyici',telefon:'00000000000',email:'tasiyici@example.invalid'};

async function istek(anahtar,tip,metin){
    const r=await fetch('/__cargolink_test/'+(tip?'tasiyici-takip':'tasiyici-oku'),{
        method:'POST', mode:'same-origin',redirect:'error',credentials:'omit',
        headers:{'X-CargoLink-Test':anahtar,'Content-Type':'application/json'},
        body:tip?JSON.stringify({tip,metin}):undefined
    });
    if(!r.ok) throw new Error(r.status===403?'TEST oturumu sona erdi. Sekmeyi yenileyin.':
        'Bildirim kaydedilemedi. Taşıma aşamasını ve açıklamayı kontrol edin.');
    return r.json();
}

export default function TestTasiyici(){
    const [durum,gonder]=useReducer(profilReducer,profil,profilDurumu);
    const [gorunum,sec]=useState('takip');
    const [g,set]=useState(null);
    const [hata,uyar]=useState('');
    const [mesgul,bekle]=useState(false);
    const anahtar=useRef(null);
    const sira=useRef(0);
    useEffect(()=>{
        let aktif=true;
        let zaman;
        async function oku(){
            const no=++sira.current;
            try {
                const veri=await istek(anahtar.current);
                if(aktif && sira.current===no) set(veri);
            } catch(err){if(aktif) uyar(err.message)}
            if(aktif) zaman=setTimeout(oku,4000);
        }
        ornek('tasiyici-oturumu').then(data=>{
            if(!aktif) return;
            anahtar.current=data.anahtar;
            set(data.g);
            zaman=setTimeout(oku,4000);
        }).catch(()=>{if(aktif) uyar('Aynı tarayıcıda yerel işveren oturumunu açıp bu sayfayı yenileyin.')});
        return ()=>{aktif=false;clearTimeout(zaman)};
    },[]);

    async function bildir(tip,metin){
        if(mesgul) return false;
        bekle(true);
        try {
            const veri=await istek(anahtar.current,tip,metin);
            sira.current++;
            set(veri);
            uyar('');
            return true;
        } catch(err){uyar(err.message);return false}
        finally {bekle(false)}
    }

    function kaydet(e){
        e.preventDefault();
        const hatalar=alanHatalari(durum.taslak);
        if(Object.keys(hatalar).length) return gonder({tip:'gecersiz',hatalar});
        gonder({tip:'basarili',profil:{...profil,...kisiselBilgiler(durum.taslak)}});
    }

    return <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="border-b bg-white">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-5 py-4">
                <strong className="font-baloo text-xl">CargoLink · TEST Taşıyıcı</strong>
                {[['takip','Yük takibi'],['profil','Profilim']].map(([key,label])=>
                    <button key={key} className="py-2 font-semibold aria-pressed:underline" aria-pressed={gorunum===key}
                        onClick={()=>sec(key)}>{label}</button>)}
            </div>
            <p className="bg-amber-50 px-4 py-3 text-center text-sm text-amber-950">YEREL TEST · Gerçek hesap değildir. Yalnızca örnek bilgi kullanın. İşveren oturumunuz değişmez.</p>
        </header>
        {hata && <p role="alert" className="p-4 text-center text-red-700">{hata}</p>}
        {!g ? !hata && <p className="p-4 text-center">TEST görüşmesi yükleniyor…</p> :
            gorunum==='profil' ? <ProfilIcerigi durum={durum} gonder={gonder} kaydet={kaydet}>
                <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                    <h2 className="font-semibold">{g.ad}</h2>
                    <p>{g.plaka} · TEST aracı</p>
                    <p className="text-sm">Profil değişiklikleri yalnızca bu sekmede tutulur ve sayfa yenilendiğinde sıfırlanır.</p>
                    <button className="font-semibold underline" onClick={()=>sec('takip')}>Yük takibine dön</button>
                </aside>
            </ProfilIcerigi> :
            <main className="mx-auto max-w-5xl px-4 py-6">
                <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                    <h1 className="font-baloo text-2xl font-bold">{g.ad} · {g.cikis} → {g.varis}</h1>
                    <YukBilgileri g={g}/>
                    <strong>TEST · Anlaşılan fiyat · {g.fiyatlar[0].fiyat.toLocaleString('tr-TR')} ₺</strong>
                    <YukTakibi g={g} rol="tasiyici" bugun={g.bugun} mesajlar={g.mesajlar} gonder={bildir} bekle={mesgul}/>
                    {g.mesajlar.map(m=><p key={m.id} className="break-words text-sm text-slate-600">
                        {new Date(m.gonderim_tarihi).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})} · {m.mesaj_metni}
                    </p>)}
                    <TestHavuzu g={g} rol="tasiyici" bugun={g.bugun} yanit={bildir} yerelOrnek/>
                </article>
            </main>}
    </div>;
}
