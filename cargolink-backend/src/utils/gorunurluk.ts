// Kişisel veri görünürlüğü: işveren telefonu herkese açık değildir (KVKK veri minimizasyonu).
export function isverenTelefonuGorunurMu(d: {
  izleyen_id?: string;
  izleyen_rol?: string;
  isveren_id: string;
  tasimaErisimiVar: boolean;
}): boolean {
  if (!d.izleyen_id) return false;
  if (d.izleyen_id === d.isveren_id) return true;
  if (d.izleyen_rol === 'admin') return true;
  return d.tasimaErisimiVar;
}
