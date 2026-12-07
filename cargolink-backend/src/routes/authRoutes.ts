import { Router } from 'express';
import { AutoController } from '../controllers/authController.js';

const router = Router();

// Kullanıcı Kayıt Rotası (POST http://localhost:5000/api/auth/register)
router.post('/register', AutoController.register);

// Kullanıcı Giriş Rotası (POST http://localhost:5000/api/auth/login)
router.post('/login', AutoController.login);

export default router;