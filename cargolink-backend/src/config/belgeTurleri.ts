import { BELGE_KURALLARI, BelgeKurali, kuralBul } from './belgeKurallari.js';

// Belge türü kaynağı tek bir arayüzün arkasındadır. Bugün kaynak koddaki kural tablosudur (belgeKurallari.ts).
// İleride yönetilebilir bir "BelgeTuruTanimi" tablosu eklenirse yalnızca bu arayüzün yeni bir uygulaması yazılır;
// liste/filtre/süre kontrolü gibi tüketiciler (belgeMerkezi, belgeSureService) değişmez.
export interface BelgeTuruKaynagi {
  tumu(): BelgeKurali[];
  bul(tur: string): BelgeKurali | undefined;
  etiket(tur: string): string;
  /** Süre bildirimi gönderilecek türler (geçerlilik tarihi anlamlı olanlar) */
  sureTakipli(tur: string): boolean;
}

export const kodKaynagi: BelgeTuruKaynagi = {
  tumu: () => BELGE_KURALLARI,
  bul: (tur) => kuralBul(tur),
  etiket: (tur) => kuralBul(tur)?.etiket ?? tur,
  sureTakipli: (tur) => kuralBul(tur)?.gecerlilik_gerekli ?? false
};

let aktif: BelgeTuruKaynagi = kodKaynagi;
export const belgeTurleri = (): BelgeTuruKaynagi => aktif;
export function belgeTuruKaynaginiDegistir(k: BelgeTuruKaynagi) { aktif = k; }
