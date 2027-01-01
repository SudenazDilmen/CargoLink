import { useEffect, useRef, useState } from 'react';
import { YukTakibi } from '../src/components/IlanSohbeti';

import {ornek} from './ornekApi';
export default function YerelGorusme({hazirla,bugun,Havuz,Yuk,mesaj,bos}){
    const [g,set]=useState(null);
    const [durum,bildir]=useState('');
    const sonIstek=useRef(0);
    useEffect(()=>{
        let aktif=true;
        let zaman;
        async function oku(komut){
            const sira=++sonIstek.current;
            try {
                const data=await ornek(komut);
                if(!aktif) return;
                if(sira===sonIstek.current){ set(data); bildir('hazır'); }
                if(!data) return;
            } catch(e){if(aktif) bildir(e.message)}
            if(aktif) zaman=setTimeout(()=>oku('oku'),4000);
        }
        oku(hazirla?'hazirla':'oku');
        return ()=>{aktif=false;clearTimeout(zaman)};
    },[hazirla]);
    async function yanit(_,islem){
        if(!['teslim','test_baslat'].includes(islem)) return;
        try {const data=await ornek(islem); sonIstek.current++; set(data)}
        catch(e){mesaj(e.message)}
    }
    if(!g){
        if(hazirla && durum!=='hazır') return <p role="status">{durum || 'TEST görüşmesi hazırlanıyor…'}</p>;
        return bos ? <p className="mt-5">Henüz fiyat talebi yok.</p> : null;
    }
    return <article className="my-5 space-y-3 rounded-xl border border-amber-300 p-5">
        <p className="text-sm font-semibold text-amber-900">YEREL TEST · Gerçek taşıyıcı hesabı değildir. Bu örnek geliştirme sunucusu kapanınca silinir.</p>
        <a href="/yerel-test/tasiyici" target="_blank" rel="noopener noreferrer" className="inline-block font-semibold underline">TEST taşıyıcı oturumunu yeni sekmede aç ↗</a>
        {durum!=='hazır' && <p role="alert">{durum}</p>}
        <h2 className="text-lg font-bold">{g.ad} · {g.cikis} → {g.varis}</h2>
        <Yuk g={g}/>
        <p>TEST · Anlaşılan fiyat · {g.fiyatlar[0].fiyat.toLocaleString('tr-TR')} ₺</p>
        <strong className="block">{g.durum==='teslim'?'TEST · Teslim onaylandı':'TEST · Anlaşma sağlandı'}</strong>
        <YukTakibi g={g} rol="isveren" bugun={g.bugun||bugun} mesajlar={g.mesajlar}/>
        {g.mesajlar.map(m=><p key={m.id} className="break-words text-sm text-slate-600">
            {new Date(m.gonderim_tarihi).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})} · {m.mesaj_metni}
        </p>)}
        <Havuz g={g} rol="isveren" bugun={bugun} yanit={yanit} yerelOrnek/>
    </article>;
}
