import { randomInt } from 'node:crypto';
import type { SirketRolu } from '@prisma/client';

export const DAVET_ROLLERI: SirketRolu[] = ['yonetici', 'operasyon', 'belge_sorumlusu', 'filo_yoneticisi', 'surucu'];
const ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışan karakterler (0/O, 1/I) yok

export const ROL_ETIKET: Record<SirketRolu, string> = {
  sahip: 'Şirket sahibi', yonetici: 'Yönetici', operasyon: 'Operasyon sorumlusu',
  belge_sorumlusu: 'Belge sorumlusu', filo_yoneticisi: 'Filo yöneticisi', surucu: 'Sürücü'
};

export function kodUret(): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALFABE[randomInt(ALFABE.length)];
  return `CL-${s}`;
}

// Rol verme kuralı: sahip her rolü verebilir; yönetici yalnızca kendi altındaki rolleri
export function rolVerebilirMi(verenRol: SirketRolu, verilecek: SirketRolu): boolean {
  if (!DAVET_ROLLERI.includes(verilecek)) return false;
  if (verenRol === 'sahip') return true;
  if (verenRol === 'yonetici') return verilecek !== 'yonetici';
  return false;
}

