import { rateLimit } from 'express-rate-limit';

const test = process.env.NODE_ENV === 'test';
const mesaj = (m: string) => ({ basarili: false, mesaj: m });

// Giriş: kaba kuvvet denemelerini yavaşlatır (başarılı girişler sayılmaz)
export const girisLimiti = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
  skipSuccessfulRequests: true, skip: () => test,
  message: mesaj('Çok fazla giriş denemesi. Lütfen 15 dakika sonra tekrar deneyin.')
});

// Kayıt: toplu hesap açmayı yavaşlatır
export const kayitLimiti = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => test,
  message: mesaj('Çok fazla kayıt denemesi. Lütfen daha sonra tekrar deneyin.')
});

// Davet kodu önizleme: oturumsuz çalıştığı için kod tahminini yavaşlatır
export const davetLimiti = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => test,
  message: mesaj('Çok fazla davet kodu denemesi. Lütfen daha sonra tekrar deneyin.')
});

// Genel API sınırı: canlı takip ve bildirim yoklaması için cömert tutuldu
export const genelLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 3000, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => test,
  message: mesaj('Çok fazla istek gönderdiniz. Lütfen biraz bekleyin.')
});
