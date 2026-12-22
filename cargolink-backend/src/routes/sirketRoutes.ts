import { Router } from 'express';
import { EkipController } from '../controllers/ekipController.js';
import { KurumsalController } from '../controllers/kurumsalController.js';
import { SirketController } from '../controllers/sirketController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

// Çoklu şirket: üyeliklerim, aktif şirketi değiştir, davet koduyla başka bir şirkete katıl
router.get('/uyeliklerim', SirketController.uyeliklerim);
router.put('/aktif', SirketController.aktifSec);
router.post('/katil', SirketController.katil);

router.get('/', AuthMiddleware.izinKontrol('sirket.gor'), SirketController.benim);
router.put('/', AuthMiddleware.izinKontrol('sirket.yonet'), SirketController.guncelle);


// Kurumsal panel: özet, sürücüler, taşımalar
router.get('/ozet', AuthMiddleware.izinKontrol('sirket.gor'), KurumsalController.ozet);
router.get('/suruculer', AuthMiddleware.izinKontrol('surucu.gor'), KurumsalController.suruculer);
router.put('/suruculer/:id', AuthMiddleware.izinKontrol('surucu.yonet'), KurumsalController.surucuGuncelle);
router.get('/tasimalar', AuthMiddleware.izinKontrol('tasima.gor'), KurumsalController.tasimalar);

// Ekip: davet kodları ve üye yönetimi
router.get('/davetler', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetListe);
router.post('/davetler', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetOlustur);
router.delete('/davetler/:id', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.davetIptal);
router.put('/uyeler/:id', AuthMiddleware.izinKontrol('uye.yonet'), EkipController.uyeGuncelle);

export default router;
