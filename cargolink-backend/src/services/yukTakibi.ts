import type { Prisma } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { gun } from './filo.js';

export type Taraf = {id:string; rol:string};
type Is = {id:string;tasiyici:string;isveren:string;durum:string;bas:string;son:string};
const asamalar = ['yukleme','yolda','teslim_bildirimi'];
const metinler = ['Yükleme başladı.', 'Yük yola çıktı.', 'Taşıyıcı teslim edildiğini bildirdi. İşveren onayı bekleniyor.'];

export function tarafKontrol(g:Is|null, kim:Taraf): asserts g is Is {
  if(!g || !((kim.rol==='isveren' && kim.id===g.isveren)||(kim.rol==='tasiyici' && kim.id===g.tasiyici)))
    throw new HttpError(404,'Görüşme bulunamadı.');
  if(!['anlasma','teslim'].includes(g.durum)) throw new HttpError(409,'Takip için fiyat anlaşması gerekli.');
}

export function takipMesaji(g:Is,kim:Taraf,gecmis:string[],tip:unknown,metin:unknown,bugun=gun()){
  tarafKontrol(g,kim);
  if(g.durum!=='anlasma') throw new HttpError(409,'Tamamlanan taşıma değiştirilemez.');
  const yazi=typeof metin==='string'?metin.trim():'';
  if(tip==null){
    if(!yazi||yazi.length>1000) throw new HttpError(400,'Mesaj 1–1000 karakter olmalıdır.');
    return {takip:null,mesaj_metni:yazi};
  }
  if(kim.rol!=='tasiyici') throw new HttpError(403,'Durumu yalnızca bu taşımanın taşıyıcısı değiştirebilir.');
  if(tip==='gecikme'){
    if(gecmis.includes('teslim_bildirimi')) throw new HttpError(409,'Teslim bildirimi sonrasında gecikme girilemez.');
    if(!yazi||yazi.length>300) throw new HttpError(400,'Gecikme için 1–300 karakterlik bir açıklama yazın.');
    return {takip:tip,mesaj_metni:'Gecikme bildirimi · '+yazi};
  }
  const index=typeof tip==='string'?asamalar.indexOf(tip):-1;
  if(index<0) throw new HttpError(400,'Geçersiz yük durumu.');
  if(gecmis.includes(asamalar[index])) return null;
  if(bugun<g.bas || asamalar.find(t=>!gecmis.includes(t))!==tip)
    throw new HttpError(409,'Yükleme tarihini ve önceki taşıma aşamasını kontrol edin.');
  return {takip:asamalar[index],mesaj_metni:metinler[index]};
}

// Taraf kontrolü işlem içinde yapılır. Görüşme ve ödeme alanlarına yazılmaz.
export async function takipKaydet(tx:Prisma.TransactionClient,g:Is,kim:Taraf,tip:unknown,metin:unknown){
  tarafKontrol(g,kim);
  const onceki=await tx.mesaj.findMany({where:{gorusme_id:g.id,takip:{not:null}},select:{takip:true}});
  const veri=takipMesaji(g,kim,onceki.map(m=>m.takip!),tip,metin);
  if(!veri) return;
  await tx.mesaj.create({data:{...veri,gorusme_id:g.id,gonderen_id:kim.id,
    alici_id:kim.rol==='tasiyici'?g.isveren:g.tasiyici,gonderim_tarihi:new Date()}});
}
