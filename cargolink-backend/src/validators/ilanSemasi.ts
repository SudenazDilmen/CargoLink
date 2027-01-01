import { z } from 'zod';
import { TEKLIF_BELGE_TURLERI } from '../config/belgeKurallari.js';

const metin = (ad: string, min: number, max: number) =>
  z.string({ error: `${ad} gerekli.` }).trim().min(min, `${ad} en az ${min} karakter olmalı.`).max(max, `${ad} en fazla ${max} karakter olabilir.`);

const tarih = (ad: string) => z.string({ error: `${ad} gerekli.` }).refine((s) => !Number.isNaN(new Date(s).getTime()), `${ad} geçerli bir tarih olmalı.`);

// Bilinmeyen alanlar atılır (zod varsayılanı): yalnızca bu alanlar servise ulaşır.
const ilanAlanlari = z.object({
  baslik: metin('Başlık', 3, 200),
  aciklama: z.string().trim().max(5000, 'Açıklama en fazla 5000 karakter olabilir.').optional().default(''),
  cikis_sehri: metin('Çıkış şehri', 2, 100),
  varis_sehri: metin('Varış şehri', 2, 100),
  yuk_turu: metin('Yük türü', 2, 100),
  tonaj: z.coerce.number({ error: 'Tonaj sayı olmalı.' }).positive('Tonaj 0\'dan büyük olmalı.').max(1000, 'Tonaj en fazla 1000 olabilir.'),
  beklenen_fiyat: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number({ error: 'Fiyat sayı olmalı.' }).min(0, 'Fiyat negatif olamaz.').max(1_000_000_000, 'Fiyat çok büyük.').optional()),
  yukleme_tarihi: tarih('Yükleme tarihi'),
  teslim_tarihi: tarih('Teslim tarihi'),
  acil_mi: z.boolean().optional(),
  esya_ozelligi: z.string().trim().max(500, 'Eşya özelliği en fazla 500 karakter olabilir.').optional(),
  // Taşıyıcıdan teklif verirken istenen işe özel belgeler (yalnızca listedeki türler; tekrarlar atılır)
  istenen_belgeler: z.array(z.enum(TEKLIF_BELGE_TURLERI, { error: 'Geçersiz belge türü.' })).max(TEKLIF_BELGE_TURLERI.length).optional().default([]).transform((a) => [...new Set(a)])
});

const tarihSirasi = { message: 'Teslim tarihi yükleme tarihinden önce olamaz.', path: ['teslim_tarihi'] };
const tarihSirasiDogru = (d: { teslim_tarihi: string; yukleme_tarihi: string }) => new Date(d.teslim_tarihi).getTime() >= new Date(d.yukleme_tarihi).getTime();

export const ilanSemasi = ilanAlanlari.refine(tarihSirasiDogru, tarihSirasi);

// Doğrudan iş isteği: ilan alanlarının tamamı + hedef taşıyıcı şirket; teklif edilen ücret zorunludur
export const istekSemasi = ilanAlanlari.extend({
  sirket_id: z.string({ error: 'Taşıyıcı seçilmedi.' }).trim().min(1, 'Taşıyıcı seçilmedi.').max(64),
  beklenen_fiyat: z.coerce.number({ error: 'Ücret sayı olmalı.' }).positive('Ücret 0\'dan büyük olmalı.').max(1_000_000_000, 'Ücret çok büyük.')
}).refine(tarihSirasiDogru, tarihSirasi);
