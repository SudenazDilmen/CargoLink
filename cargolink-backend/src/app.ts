import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import rotaRoutes from './routes/rotaRoutes.js';
import profilRoutes from './routes/profilRoutes.js';

import filo from './routes/filo.js';
const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use('/api/filo', filo);
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/rota', rotaRoutes);
app.use('/api/profil', profilRoutes);

app.get('/test', (req, res) => {
  res.json({ message: 'API çalışıyor!' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server ${PORT} portunda çalışıyor...`);
});

export default app;
