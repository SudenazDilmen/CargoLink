-- Oturum iptali: token_surumu artırıldığında kullanıcının eski token'ları geçersiz olur.
ALTER TABLE "Kullanici" ADD COLUMN "token_surumu" INTEGER NOT NULL DEFAULT 0;
