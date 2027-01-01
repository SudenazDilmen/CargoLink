// Entegrasyon testleri GERÇEK bir PostgreSQL'e bağlanır (DATABASE_URL). Üretim/geliştirme veritabanında ÇALIŞTIRMAYIN:
// ayrı bir test veritabanı kullanın (örn. cargolink_test).
import express from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../../src/config/jwt.js';
import belgeRoutes from '../../src/routes/belgeRoutes.js';
import tasiyiciBelgeRoutes from '../../src/routes/tasiyiciBelgeRoutes.js';
import dosyaRoutes from '../../src/routes/dosyaRoutes.js';
import sirketRoutes from '../../src/routes/sirketRoutes.js';
import aracRoutes from '../../src/routes/aracRoutes.js';
import belgeMerkeziRoutes from '../../src/routes/belgeMerkeziRoutes.js';
import takipRoutes from '../../src/routes/takipRoutes.js';
import iptalRoutes from '../../src/routes/iptalRoutes.js';
import degerlendirmeRoutes from '../../src/routes/degerlendirmeRoutes.js';
import jobRoutes from '../../src/routes/jobRoutes.js';
import authRoutes from '../../src/routes/authRoutes.js';
import { bulunamadi, hataYakalayici } from '../../src/middlewares/hataYakala.js';
import odemeRoutes from '../../src/routes/odemeRoutes.js';
import teklifRoutes from '../../src/routes/teklifRoutes.js';
import eslestirmeRoutes from '../../src/routes/eslestirmeRoutes.js';
import istekRoutes from '../../src/routes/istekRoutes.js';
import tasiyiciIncelemeRoutes from '../../src/routes/tasiyiciIncelemeRoutes.js';
import mesajRoutes from '../../src/routes/mesajRoutes.js';
import teklifBelgeRoutes from '../../src/routes/teklifBelgeRoutes.js';

export function uygulama() {
  const app = express();
  app.use('/api/belgeler', express.json({ limit: '8mb' }), belgeRoutes);
  app.use('/api/tasiyici-belgeleri', express.json({ limit: '8mb' }), tasiyiciBelgeRoutes);
  app.use('/api/belge-merkezi', express.json(), belgeMerkeziRoutes);
  app.use('/api/dosya', dosyaRoutes);
  app.use('/api/sirket', express.json(), sirketRoutes);
  app.use('/api/araclar', express.json({ limit: '8mb' }), aracRoutes);
  app.use('/api/tasiyici-profil', express.json(), tasiyiciIncelemeRoutes);
  app.use('/api/takip', express.json(), takipRoutes);
  app.use('/api/iptal', express.json(), iptalRoutes);
  app.use('/api/degerlendirmeler', express.json(), degerlendirmeRoutes);
  app.use('/api/teklif-belgeleri', express.json({ limit: '8mb' }), teklifBelgeRoutes);
  app.use('/api/teklifler', express.json(), teklifRoutes);
  app.use('/api/eslestirme', express.json(), eslestirmeRoutes);
  app.use('/api/istekler', express.json(), istekRoutes);
  app.use('/api/mesajlar', express.json(), mesajRoutes);
  app.use(express.json());
  app.use('/api/jobs', jobRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api', bulunamadi);
  app.use(hataYakalayici);
  app.use('/api/odemeler', express.json(), odemeRoutes);
  return app;
}

export function token(id: string, rol: string, tv = 0) { return jwt.sign({ id, rol, tv }, JWT_SECRET, { expiresIn: '1h' }); }

export const pdf = (metin = 'deneme') => ({ dosya_adi: 'belge.pdf', icerik_base64: Buffer.from(`%PDF-1.4\n${metin}\n`).toString('base64') });
export const yarin = (gun = 400) => new Date(Date.now() + gun * 86400000).toISOString().slice(0, 10);

export async function istek(taban: string, yol: string, opt: { token?: string; method?: string; body?: unknown } = {}) {
  const r = await fetch(taban + yol, {
    method: opt.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(opt.token ? { authorization: 'Bearer ' + opt.token } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  const ct = r.headers.get('content-type') || '';
  return { durum: r.status, json: ct.includes('json') ? await r.json() : null, metin: ct.includes('json') ? null : await r.text(), baslik: r.headers };
}
