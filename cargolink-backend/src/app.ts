import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import teklifRoutes from './routes/teklifRoutes.js';
import bildirimRoutes from './routes/bildirimRoutes.js';
import degerlendirmeRoutes from './routes/degerlendirmeRoutes.js';
import rotaRoutes from './routes/rotaRoutes.js';
import eslestirmeRoutes from './routes/eslestirmeRoutes.js';
import mesajRoutes from './routes/mesajRoutes.js';
import odemeRoutes from './routes/odemeRoutes.js';
import profilRoutes from './routes/profilRoutes.js';
import takipRoutes from './routes/takipRoutes.js';
import belgeRoutes from './routes/belgeRoutes.js';
import tasiyiciBelgeRoutes from './routes/tasiyiciBelgeRoutes.js';
import sirketRoutes from './routes/sirketRoutes.js';
import aracRoutes from './routes/aracRoutes.js';
import filoRoutes from './routes/filoRoutes.js';
import davetRoutes from './routes/davetRoutes.js';

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Belge yükleme base64 gövde taşır; bu rota genel 100 KB sınırından önce, kendi sınırıyla bağlanır
app.use('/api/belgeler', express.json({ limit: '8mb' }), belgeRoutes);
app.use('/api/tasiyici-belgeleri', express.json({ limit: '8mb' }), tasiyiciBelgeRoutes);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/teklifler', teklifRoutes);
app.use('/api/bildirimler', bildirimRoutes);
app.use('/api/degerlendirmeler', degerlendirmeRoutes);
app.use('/api/rota', rotaRoutes);
app.use('/api/eslestirme', eslestirmeRoutes);
app.use('/api/mesajlar', mesajRoutes);
app.use('/api/odemeler', odemeRoutes);
app.use('/api/profil', profilRoutes);
app.use('/api/takip', takipRoutes);
app.use('/api/sirket', sirketRoutes);
app.use('/api/araclar', aracRoutes);
app.use('/api/filo', filoRoutes);
app.use('/api/davet', davetRoutes);

app.get('/test', (req, res) => {
  res.json({ message: 'API çalışıyor!' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server ${PORT} portunda çalışıyor...`);
});

export default app;
