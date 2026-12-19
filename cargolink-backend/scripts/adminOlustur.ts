// Kullanım: npm run admin:olustur -- eposta sifre "Ad" "Soyad" 05xxxxxxxxx
// Yönetici hesabı kayıt ekranından açılamaz; demo/teslim için bu betikle oluşturulur.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import db from '../src/config/db.js';

const [email, sifre, ad = 'Sistem', soyad = 'Yöneticisi', telefon = '05000000000'] = process.argv.slice(2);

if (!email || !sifre || sifre.length < 8) {
  console.error('Kullanım: npm run admin:olustur -- eposta sifre(en az 8 karakter) [Ad] [Soyad] [telefon]');
  process.exit(1);
}

const mevcut = await db.kullanici.findUnique({ where: { email } });
if (mevcut) {
  console.error('Bu e-posta zaten kayıtlı.');
  await db.$disconnect();
  process.exit(1);
}

const sifre_hash = await bcrypt.hash(sifre, 10);
await db.kullanici.create({ data: { email, sifre_hash, ad, soyad, telefon, rol: 'admin', email_dogrulandi: true } });
console.log(`Yönetici oluşturuldu: ${email}`);
await db.$disconnect();
