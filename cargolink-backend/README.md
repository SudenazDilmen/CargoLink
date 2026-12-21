
## Entegrasyon testleri (gerçek PostgreSQL)

Birim testleri (`npm test`) veritabanı istemez. Entegrasyon testleri gerçek PostgreSQL'e bağlanır; **geliştirme veritabanında çalıştırılmamalıdır**.

```bash
# 1) Bir kerelik: pg sürücüsü (yalnızca test kurulum betiği için)
npm install -D pg

# 2) Boş bir TEST veritabanı kur (adı "_test" ile bitmeli; betik başka adı reddeder, her çalıştırmada sıfırlar)
TEST_DATABASE_URL="postgresql://KULLANICI:SIFRE@localhost:5435/cargolink_test" npm run test:entegrasyon:kur

# 3) Testleri çalıştır
DATABASE_URL="postgresql://KULLANICI:SIFRE@localhost:5435/cargolink_test" JWT_SECRET=test_anahtar_en_az_16_karakter DEPO_SURUCU=yerel NODE_ENV=test npm run test:entegrasyon
```

Her çalıştırmadan önce 2. adım tekrarlanmalıdır (testler veriyi değiştirir).
