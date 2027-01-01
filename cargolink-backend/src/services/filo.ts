import { sehirBul } from '../utils/sehirler.js';

export const gun = (date = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(date);
export const plaka = (s:string) => s.toUpperCase().replace(/[\s-]/g, '');

type Rota = {bas:string, son:string, cikis:string, varis:string};
type Arac = {sehir:string, konumTarihi:Date};

// Teslim gününde dönüş yükü alınabilir. Yeni taşıma son güne kadar aracı ayırır.
export function uygunGun(a:Arac, q:Rota, isler:Rota[]) {
  let yer = a.sehir;
  let ilk = q.bas;
  for (const is of [...isler].sort((x,y)=>x.son.localeCompare(y.son))) {
    if (is.son < gun(a.konumTarihi)) continue;
    if (is.bas > q.son) break;
    if (is.bas === q.son && is.son > q.son && sehirBul(is.cikis)?.ad === q.varis) break;
    if (is.son > q.son) return null;
    yer = sehirBul(is.varis)?.ad ?? '';
    if (is.son >= ilk) {
      if (is.son === q.son && is.bas === is.son) return null;
      ilk = is.son;
    }
  }
  return yer === q.cikis ? ilk : null;
}
