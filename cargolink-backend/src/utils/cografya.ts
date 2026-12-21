// Bir noktanın, çıkış–varış doğru parçasına kuş uçuşu uzaklığı (km). Kısa mesafeler için düzlemsel yaklaşım.
export function dogruyaUzaklikKm(p: { enlem: number; boylam: number }, a: { enlem: number; boylam: number }, b: { enlem: number; boylam: number }) {
  const KM_ENLEM = 111.32;
  const k = Math.cos((a.enlem * Math.PI) / 180);
  const x = (n: { enlem: number; boylam: number }) => (n.boylam - a.boylam) * KM_ENLEM * k;
  const y = (n: { enlem: number; boylam: number }) => (n.enlem - a.enlem) * KM_ENLEM;
  const px = x(p), py = y(p), bx = x(b), by = y(b);
  const len2 = bx * bx + by * by;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
  return Math.hypot(px - t * bx, py - t * by);
}

