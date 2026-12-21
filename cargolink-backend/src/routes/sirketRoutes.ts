import { Router } from 'express';
import { EkipController } from '../controllers/ekipController.js';
import { SirketController } from '../controllers/sirketController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

router.get('/', AuthMiddleware.izinKontrol('sirket.gor'), SirketController.benim);
router.put('/', AuthMiddleware.izinKontrol('sirket.yonet'), SirketController.guncelle);


// Ekip: davet kodları ve üye yönetimi
router.get('/davetler', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetListe);
router.post('/davetler', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetOlustur);
router.delete('/davetler/:id', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetIptal);
router.put('/uyeler/:id', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.uyeGuncelle);

export default router;
