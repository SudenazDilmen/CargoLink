import { Router } from 'express';
import { secenekler } from '../services/basvuru.js';
import { AutoController } from '../controllers/authController.js';

const router = Router();
router.get('/basvuru', (_,res)=>{res.json(secenekler)});
router.put('/basvuru', AutoController.yenile);

// Kullanıcı Kayıt Rotası (POST http://localhost:5000/api/auth/register)
router.post('/register', AutoController.register);

// Kullanıcı Giriş Rotası (POST http://localhost:5000/api/auth/login)
router.post('/login', AutoController.login);

export default router;
