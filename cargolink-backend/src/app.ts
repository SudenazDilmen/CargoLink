import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { genelLimit } from './middlewares/limitler.js';
import authRoutes from './routes/authRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import teklifRoutes from './routes/teklifRoutes.js';
import istekRoutes from './routes/istekRoutes.js';
import tasiyiciIncelemeRoutes from './routes/tasiyiciIncelemeRoutes.js';
import bildirimRoutes from './routes/bildirimRoutes.js';
import degerlendirmeRoutes from './routes/degerlendirmeRoutes.js';
import rotaRoutes from './routes/rotaRoutes.js';
import eslestirmeRoutes from './routes/eslestirmeRoutes.js';
import mesajRoutes from './routes/mesajRoutes.js';
import { bulunamadi, hataYakalayici } from './middlewares/hataYakala.js';
import odemeRoutes from './routes/odemeRoutes.js';
import iptalRoutes from './routes/iptalRoutes.js';
import profilRoutes from './routes/profilRoutes.js';
import takipRoutes from './routes/takipRoutes.js';
import teklifBelgeRoutes from './routes/teklifBelgeRoutes.js';
import belgeRoutes from './routes/belgeRoutes.js';
import tasiyiciBelgeRoutes from './routes/tasiyiciBelgeRoutes.js';
import sirketRoutes from './routes/sirketRoutes.js';
import aracRoutes from './routes/aracRoutes.js';
import filoRoutes from './routes/filoRoutes.js';
import dosyaRoutes from './routes/dosyaRoutes.js';
import belgeMerkeziRoutes from './routes/belgeMerkeziRoutes.js';
import { sureKontroluBaslat } from './services/belgeSureService.js';
import adminKullaniciRoutes from './routes/adminKullaniciRoutes.js';

const app = express();

// Ters vekil (reverse proxy) arkasında gerçek istemci IP'sini görmek için (oran sınırı): TRUST_PROXY=1
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// İzinli kökenler CORS_ORIGINS (virgülle ayrılmış) ile verilir; yoksa yerel geliştirme adresleri
const izinliKokenler = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',').map((k) => k.trim()).filter(Boolean);

app.use(cors({
  origin: izinliKokenler,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use('/api', genelLimit);

// Belge yükleme base64 gövde taşır; bu rota genel 100 KB sınırından önce, kendi sınırıyla bağlanır
app.use('/api/belgeler', express.json({ limit: '8mb' }), belgeRoutes);
app.use('/api/araclar', express.json({ limit: '8mb' }), aracRoutes);
app.use('/api/teklif-belgeleri', express.json({ limit: '8mb' }), teklifBelgeRoutes);
app.use('/api/tasiyici-belgeleri', express.json({ limit: '8mb' }), tasiyiciBelgeRoutes);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/teklifler', teklifRoutes);
app.use('/api/istekler', istekRoutes);
app.use('/api/tasiyici-profil', tasiyiciIncelemeRoutes);
app.use('/api/bildirimler', bildirimRoutes);
app.use('/api/degerlendirmeler', degerlendirmeRoutes);
app.use('/api/rota', rotaRoutes);
app.use('/api/eslestirme', eslestirmeRoutes);
app.use('/api/mesajlar', mesajRoutes);
app.use('/api/odemeler', odemeRoutes);
app.use('/api/iptal', iptalRoutes);
app.use('/api/profil', profilRoutes);
app.use('/api/takip', takipRoutes);
app.use('/api/sirket', sirketRoutes);
app.use('/api/filo', filoRoutes);
app.use('/api/dosya', dosyaRoutes);
app.use('/api/admin/kullanicilar', adminKullaniciRoutes);
app.use('/api/belge-merkezi', belgeMerkeziRoutes);

app.get('/test', (req, res) => {
  res.json({ message: 'API çalışıyor!' });
});

app.use('/api', bulunamadi);
app.use(hataYakalayici);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server ${PORT} portunda çalışıyor...`);
  sureKontroluBaslat();
});

export default app;
