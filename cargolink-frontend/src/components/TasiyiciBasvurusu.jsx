import { useEffect, useState } from 'react';
import api from '../api/axios';

const yeniArac = () => ({tur:'', plaka:'', sahiplik:'ozmal', aracBarkod:''});
const alan = 'block w-full mt-1 rounded-xl border-2 border-gray-100 bg-cargo-50 px-3 py-2.5 text-sm outline-none focus:border-cargo-300';

function Barkod({label, value, change}) {
    return <label className="block">{label}
        <input className={alan} autoComplete="off" maxLength={128} placeholder="Varsa belge barkod numarası"
            value={value || ''} onChange={e=>change(e.target.value)}/>
    </label>;
}

export default function TasiyiciBasvurusu({basvuru, setBasvuru}) {
    const [liste, secenekler] = useState(null);
    const [hata, hataGoster] = useState(false);
    useEffect(()=>{
        api.get('/auth/basvuru').then(r=>secenekler(r.data)).catch(()=>hataGoster(true));
    },[]);
    if (hata) return <p role="alert">Başvuru seçeneklerine erişilemiyor. Sayfayı yenileyin.</p>;
    if (!liste) return <p>Başvuru seçenekleri yükleniyor…</p>;
    const {tip, faaliyet, araclar} = basvuru;
    const sirket = tip==='sirket';
    const degistir = alanlar => setBasvuru({...basvuru,...alanlar});
    const aracDegistir = (i, alanlar) => degistir({araclar:araclar.map((a,j)=>i===j?{...a,...alanlar}:a)});
    return <section className="space-y-4 text-sm text-slate-700">
        <div className="rounded-xl bg-amber-50 p-4 text-amber-950">
            <strong>Yurt içi taşıma · Doğrulama erişimi yok</strong>
            <p className="mt-1">Başvurular alınır. Yetkili e-Devlet bağlantısı kurulana ve tüm kontroller başarılı olana kadar hesap açılmaz, araçlar listelenmez.</p>
        </div>
        <label className="block">Nasıl taşıma yapıyorsunuz?
            <select required className={alan} value={tip} onChange={e=>setBasvuru({
                kapsam:'yurtici', tip:e.target.value, faaliyet:'', araclar:[yeniArac()]
            })}>
                <option value="">Seçin</option>
                <option value="bireysel">Kendi tek aracımı kullanıyorum</option>
                <option value="sirket">Lojistik şirketi adına başvuruyorum</option>
            </select>
        </label>
        {tip && <>
            {sirket && <label className="block">Şirket unvanı
                <input className={alan} required maxLength={150} value={basvuru.unvan||''} onChange={e=>degistir({unvan:e.target.value})}/>
            </label>}
            <label className="block">Taşıma faaliyeti
                <select required className={alan} value={faaliyet} onChange={e=>degistir({faaliyet:e.target.value,faaliyetBarkod:''})}>
                    <option value="">Seçin</option>
                    {Object.entries(liste.faaliyetler).map(([k,v])=><option key={k} value={k}>{v}</option>)}
                </select>
            </label>
            <div className="border-t pt-3 leading-relaxed">
                <strong>Başvuru belgeleri</strong>
                <p>Bu kategoriler ön değerlendirme içindir. Belgenin kapsamı veya barkodla sunulması kesinleşmemişse alanı boş bırakın. Eksikler başvuruda gösterilir.</p>
                <p className="mt-2">Yalnızca doğrulama için ilgili barkodu girin. e-Devlet şifresi, kimlik numarası, sağlık veya psikoteknik raporu paylaşmayın. Barkodlar şifrelenir ve profilde gösterilmez.</p>
            </div>
            <Barkod label={liste.belgeler[tip]} value={basvuru.kisiBarkod} change={kisiBarkod=>degistir({kisiBarkod})}/>
            {faaliyet && <Barkod label={liste.belgeler[faaliyet]} value={basvuru.faaliyetBarkod} change={faaliyetBarkod=>degistir({faaliyetBarkod})}/>}
            {araclar.map((a,i)=><fieldset className="space-y-3 border-t pt-3" key={i}>
                <legend className="pr-3 font-semibold">{i+1}. araç</legend>
                <div className="grid grid-cols-2 gap-2">
                    <label>Plaka<input className={alan} required maxLength={16} value={a.plaka} onChange={e=>aracDegistir(i,{plaka:e.target.value})}/></label>
                    <label>Araç türü<select className={alan} required value={a.tur} onChange={e=>aracDegistir(i,{tur:e.target.value})}>
                        <option value="">Seçin</option>
                        {liste.turler.map(t=><option key={t} value={t}>{t.replace('_',' ').replace('Tir','Tır')}</option>)}
                    </select></label>
                </div>
                {sirket && <label className="block">Araç kullanımı
                    <select className={alan} value={a.sahiplik} onChange={e=>aracDegistir(i,{sahiplik:e.target.value,kullanimBarkod:''})}>
                        <option value="ozmal">Şirkete ait</option><option value="kiralik">Kiralık</option>
                    </select>
                </label>}
                <Barkod label={liste.belgeler.arac} value={a.aracBarkod} change={aracBarkod=>aracDegistir(i,{aracBarkod})}/>
                {a.sahiplik==='kiralik' && <Barkod label={liste.belgeler.kiralik} value={a.kullanimBarkod} change={kullanimBarkod=>aracDegistir(i,{kullanimBarkod})}/>}
                {sirket && araclar.length>1 && <button type="button" className="underline" onClick={()=>degistir({araclar:araclar.filter((_,j)=>i!==j)})}>Aracı kaldır</button>}
            </fieldset>)}
            {sirket && <button type="button" className="font-semibold text-cargo-700 underline" onClick={()=>degistir({araclar:[...araclar,yeniArac()]})}>+ Araç ekle</button>}
        </>}
    </section>;
}
