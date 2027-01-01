import db from '../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { JWT_SECRET } from '../config/jwt.js';
import { basvuruHazirla, dogrulanmisTasiyici, mesajlar } from './basvuru.js';
import { HttpError } from '../utils/httpError.js';

const publicFields={id:true,ad:true,soyad:true,email:true,telefon:true,rol:true} as const;
const metin=(x:unknown)=>typeof x==='string'?x.trim():'';
type Kimlik={email:string;sifre:string};

async function kimlik({email,sifre}:Kimlik) {
  if(!metin(email)||typeof sifre!=='string'||!sifre) throw new HttpError(400,'E-posta ve şifre gerekli.');
  const k=await db.kullanici.findUnique({where:{email:metin(email)},select:{
    ...publicFields,sifre_hash:true,aktif:true,basvuru:{select:{durum:true,eksikler:true}}
  }});
  if(!k || !await bcrypt.compare(sifre,k.sifre_hash))
    throw new HttpError(400,'Geçersiz e-posta veya şifre.');
  return k;
}

export class AuthService {
  static async registerUser(data:Kimlik & {rol:unknown; ad:string; soyad:string; telefon:string; basvuru?:unknown}) {
    const {rol,sifre}=data;
    if(rol!=='isveren' && rol!=='tasiyici') throw new HttpError(400,'Geçersiz rol.');
    const ad=metin(data.ad), soyad=metin(data.soyad), email=metin(data.email);
    const telefon=metin(data.telefon).replace(/[\s()-]/g,'');
    if(!ad||!soyad||ad.length>50||soyad.length>50||!/^\+?\d{10,13}$/.test(telefon)||
       email.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||typeof sifre!=='string'||
       sifre.length<6||Buffer.byteLength(sifre)>72)
      throw new HttpError(400,'Ad, soyad, e-posta, telefon ve şifreyi kontrol edin. Şifre en az 6 karakter ve en fazla 72 bayt olmalıdır.');
    const id=randomUUID();
    const basvuru=rol==='tasiyici'?basvuruHazirla(data.basvuru,id):null;
    const hesap=await db.kullanici.create({data:{
      id,ad,soyad,email,telefon,rol,sifre_hash:await bcrypt.hash(sifre,10),aktif:rol==='isveren',
      ...(basvuru?{basvuru:{create:basvuru}}:{})
    },select:publicFields});
    return basvuru?{durum:basvuru.durum,eksikler:basvuru.eksikler}:hesap;
  }

  static async yenile(data:Kimlik & {basvuru:unknown}) {
    const k=await kimlik(data);
    if(k.rol!=='tasiyici'||k.basvuru?.durum==='dogrulandi'||(!k.aktif&&!k.basvuru))
      throw new HttpError(403,'Bu hesap için başvuru güncellenemez.');
    const belge=basvuruHazirla(data.basvuru,k.id);
    await db.kullanici.update({where:{id:k.id,rol:'tasiyici',OR:[
      {basvuru:null,aktif:true},{basvuru:{is:{durum:{in:['eksik_belge','erisim_yok','hata','beklemede']}}}}
    ]},data:{aktif:false,basvuru:{upsert:{create:belge,update:belge}}}});
    return {durum:belge.durum,eksikler:belge.eksikler};
  }

  static async loginUser(data:Kimlik){
    const {sifre_hash,aktif,basvuru,...kullanici}=await kimlik(data);
    const {id,rol}=kullanici;
    if(rol==='tasiyici' && !await db.kullanici.count({where:{...dogrulanmisTasiyici,id}})){
      if(!basvuru && aktif) throw new HttpError(403,'Taşıyıcı doğrulama kaydınız yok. Kayıt sayfasından mevcut hesap için başvuru gönderin.');
      if(basvuru && basvuru.durum!=='dogrulandi')
        throw new HttpError(403,[mesajlar[basvuru.durum],...basvuru.eksikler].join(' '));
      throw new HttpError(403,'Taşıyıcı erişimi kapalı.');
    }
    if(!aktif || (rol!=='tasiyici' && rol!=='isveren')) throw new HttpError(403,'Hesabınız aktif değil.');
    return {kullanici,token:jwt.sign({id,rol},JWT_SECRET,{expiresIn:'1d'})};
  }
}
