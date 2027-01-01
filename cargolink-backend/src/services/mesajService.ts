import db from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { BildirimService } from './bildirimService.js';
import { dogrulanmisTasiyici } from './basvuru.js';
import { takipKaydet, tarafKontrol, type Taraf } from './yukTakibi.js';
import type { Prisma } from '@prisma/client';

async function gorusmeBul(tx:Prisma.TransactionClient,id:string,kim:Taraf,kosul:Prisma.KullaniciWhereInput){
  const g=await tx.gorusme.findUnique({where:{id},select:{
    id:true,tasiyici:true,isveren:true,durum:true,bas:true,son:true
  }});
  tarafKontrol(g,kim);
  if(!await tx.kullanici.count({where:{AND:[kosul,{id:g.tasiyici}]}}))
    throw new HttpError(403,'Görüşme kullanılamıyor.');
  return g;
}

const MAKS_UZUNLUK = 1000;

// Sohbet bir ilan çevresinde, ilan sahibi ile o ilana teklif vermiş bir taşıyıcı arasında geçer.
// Taraf hesabı tek yerde yapılır; böylece okuma ve yazma aynı kuralı kullanır.
async function tarafiBul(ilan_id: string, kullanici_id: string, karsi_id?: string) {
  const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
  if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');

  if (ilan.isveren_id === kullanici_id) {
    // İşveren: konuşacağı taşıyıcıyı belirtmeli ve o taşıyıcı teklif vermiş olmalı
    if (!karsi_id) throw new HttpError(400, 'Mesajlaşmak istediğiniz taşıyıcı belirtilmelidir.');
    const teklif = await db.teklif.findFirst({ where: { ilan_id, tasiyici_id: karsi_id } });
    if (!teklif) throw new HttpError(403, 'Bu taşıyıcı ilanınıza teklif vermediği için mesajlaşamazsınız.');
    return { ilan, tasiyici_id: karsi_id, isveren_id: ilan.isveren_id, gonderen_isveren: true };
  }

  // Taşıyıcı: yalnızca teklif verdiği ilanın sahibiyle konuşabilir
  const teklif = await db.teklif.findFirst({ where: { ilan_id, tasiyici_id: kullanici_id } });
  if (!teklif) throw new HttpError(403, 'Mesajlaşmak için önce bu ilana teklif vermelisiniz.');
  return { ilan, tasiyici_id: kullanici_id, isveren_id: ilan.isveren_id, gonderen_isveren: false };
}

function sohbetFiltresi(ilan_id: string, isveren_id: string, tasiyici_id: string) {
  return {
    ilan_id,
    OR: [
      { gonderen_id: isveren_id, alici_id: tasiyici_id },
      { gonderen_id: tasiyici_id, alici_id: isveren_id }
    ]
  };
}

export class MesajService {
  static async gorusmeMesajlari(id:string,kim:Taraf,kosul:Prisma.KullaniciWhereInput=dogrulanmisTasiyici){
    const g=await gorusmeBul(db,id,kim,kosul);
    const where={gorusme_id:id,OR:[
      {gonderen_id:g.isveren,alici_id:g.tasiyici},
      {gonderen_id:g.tasiyici,alici_id:g.isveren}
    ]};
    await db.mesaj.updateMany({where:{...where,alici_id:kim.id,okundu:false},data:{okundu:true}});
    const liste=await db.mesaj.findMany({where,orderBy:[{gonderim_tarihi:'asc'},{id:'asc'}],
      select:{id:true,takip:true,mesaj_metni:true,gonderim_tarihi:true,gonderen_id:true,okundu:true}});
    return {durum:g.durum,veri:liste.map(({gonderen_id,...m})=>({...m,benim:gonderen_id===kim.id}))};
  }

  static async gorusmeGonder(id:string,kim:Taraf,tip:unknown,metin:unknown,kosul:Prisma.KullaniciWhereInput=dogrulanmisTasiyici){
    await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "Gorusme" WHERE id=${id} AND (tasiyici=${kim.id} OR isveren=${kim.id}) FOR UPDATE`;
      const g=await gorusmeBul(tx,id,kim,kosul);
      await takipKaydet(tx,g,kim,tip,metin);
    },{isolationLevel:'ReadCommitted'});
  }

  // Sohbetin mesajlarını getirir ve bana gelenleri okundu yapar
  static async mesajlar(ilan_id: string, kullanici_id: string, karsi_id?: string) {
    const t = await tarafiBul(ilan_id, kullanici_id, karsi_id);
    const where = sohbetFiltresi(ilan_id, t.isveren_id, t.tasiyici_id);

    await db.mesaj.updateMany({
      where: { ...where, alici_id: kullanici_id, okundu: false },
      data: { okundu: true }
    });

    const liste = await db.mesaj.findMany({
      where,
      orderBy: { gonderim_tarihi: 'asc' },
      take: 200
    });

    return liste.map((m) => ({
      id: m.id,
      mesaj_metni: m.mesaj_metni,
      gonderim_tarihi: m.gonderim_tarihi,
      benim: m.gonderen_id === kullanici_id,
      okundu: m.okundu
    }));
  }

  static async gonder(ilan_id: string, kullanici_id: string, metin: unknown, karsi_id?: string) {
    const mesaj_metni = typeof metin === 'string' ? metin.trim() : '';
    if (!mesaj_metni) throw new HttpError(400, 'Mesaj boş olamaz.');
    if (mesaj_metni.length > MAKS_UZUNLUK) throw new HttpError(400, `Mesaj en fazla ${MAKS_UZUNLUK} karakter olabilir.`);

    const t = await tarafiBul(ilan_id, kullanici_id, karsi_id);
    if (t.ilan.durum === 'iptal') throw new HttpError(400, 'İptal edilen ilan için mesajlaşılamaz.');

    const alici_id = t.gonderen_isveren ? t.tasiyici_id : t.isveren_id;

    const kayit = await db.mesaj.create({
      data: { ilan_id, gonderen_id: kullanici_id, alici_id, mesaj_metni }
    });

    // Bildirim şişmesin: aynı ilan için okunmamış bir "yeni_mesaj" bildirimi varsa yenisini açmayız
    const link = `/ilanlar/${ilan_id}`;
    const bekleyen = await db.bildirim.findFirst({
      where: { kullanici_id: alici_id, tip: 'yeni_mesaj', link, okundu: false }
    });
    if (!bekleyen) {
      const gonderen = await db.kullanici.findUnique({ where: { id: kullanici_id }, select: { ad: true, soyad: true } });
      await BildirimService.olustur({
        kullanici_id: alici_id,
        tip: 'yeni_mesaj',
        baslik: 'Yeni mesajınız var',
        mesaj: `${gonderen?.ad ?? ''} ${gonderen?.soyad ?? ''} "${t.ilan.baslik}" ilanı hakkında size mesaj gönderdi.`.trim(),
        link
      });
    }

    return {
      id: kayit.id,
      mesaj_metni: kayit.mesaj_metni,
      gonderim_tarihi: kayit.gonderim_tarihi,
      benim: true,
      okundu: false
    };
  }

  // İşveren: ilanına teklif veren taşıyıcılar, son mesaj ve okunmamış sayısıyla
  static async konusmalar(ilan_id: string, isveren_id: string) {
    const ilan = await db.ilan.findUnique({ where: { id: ilan_id } });
    if (!ilan) throw new HttpError(404, 'İlan bulunamadı.');
    if (ilan.isveren_id !== isveren_id) throw new HttpError(403, 'Bu ilanın konuşmalarını görme yetkiniz yok.');

    const teklifler = await db.teklif.findMany({
      where: { ilan_id },
      include: { tasiyici: { select: { id: true, ad: true, soyad: true } } },
      orderBy: { olusturma_tarihi: 'asc' }
    });

    const sonuc = [];
    for (const t of teklifler) {
      const where = sohbetFiltresi(ilan_id, isveren_id, t.tasiyici_id);
      const [son, okunmamis] = await Promise.all([
        db.mesaj.findFirst({ where, orderBy: { gonderim_tarihi: 'desc' } }),
        db.mesaj.count({ where: { ...where, alici_id: isveren_id, okundu: false } })
      ]);
      sonuc.push({
        tasiyici: t.tasiyici,
        son_mesaj: son ? son.mesaj_metni : null,
        son_tarih: son ? son.gonderim_tarihi : null,
        okunmamis
      });
    }

    // Mesajı olanlar en son yazışmaya göre üstte
    sonuc.sort((a, b) => (b.son_tarih?.getTime() ?? 0) - (a.son_tarih?.getTime() ?? 0));
    return sonuc;
  }
}
