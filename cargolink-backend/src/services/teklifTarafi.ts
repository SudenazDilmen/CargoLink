import db from '../config/db.js';
import { izinVarMi, type Izin } from '../config/izinler.js';

// Taşıyıcı tarafı: BİREYSEL taşıyıcıda teklifi veren kişinin kendisi, KURUMSAL taşıyıcıda şirkettir.
// Teklif/mesaj/ödeme şirkete bağlıdır (sirket_id); tasiyici_id teklifi sisteme giren kişidir (iz kaydı + iletişim kişisi).
// Şirket teklifinde yetki, kişinin O ŞİRKETTEKİ güncel üyeliğine ve rolüne bağlıdır: ayrılan ya da pasifleşen çalışan,
// kendi girdiği teklifin yönetimini kaybeder. Aktif şirket seçimi bu kontrolü etkilemez (her şirket kendi kaynağına erişir).
export interface TeklifTarafiKaydi { tasiyici_id: string; sirket_id: string | null }

export async function sirketRolu(kullanici_id: string, sirket_id: string) {
  const u = await db.sirketUyesi.findFirst({ where: { kullanici_id, sirket_id, aktif: true }, select: { rol: true } });
  return u?.rol ?? null;
}

export async function teklifTarafindaMi(kullanici_id: string, t: TeklifTarafiKaydi, izin: Izin = 'teklif.ver'): Promise<boolean> {
  if (!t.sirket_id) return t.tasiyici_id === kullanici_id;
  return izinVarMi(await sirketRolu(kullanici_id, t.sirket_id), izin);
}

// Bildirim / sohbet alıcıları: teklifi veren kişi (hâlâ yetkiliyse) ve şirketteki ilgili yetkililer
export async function teklifTarafiKullanicilari(t: TeklifTarafiKaydi, izin: Izin = 'teklif.ver'): Promise<string[]> {
  if (!t.sirket_id) return [t.tasiyici_id];
  const uyeler = await db.sirketUyesi.findMany({ where: { sirket_id: t.sirket_id, aktif: true }, select: { kullanici_id: true, rol: true } });
  const idler = uyeler.filter(u => izinVarMi(u.rol, izin)).map(u => u.kullanici_id);
  return [...new Set(idler)];
}
