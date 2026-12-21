// Biçim ve sağlama (checksum) doğrulamaları. Bir numaranın resmi kayıtta VAR olduğunu kanıtlamaz;
// gerçek sorgulama için GİB / NVİ servisleri gerekir ve bu projede kullanılmaz.

export function vergiNoGecerliMi(vkn: string): boolean {
  if (!/^\d{10}$/.test(vkn)) return false;
  const d = vkn.split('').map(Number);
  let toplam = 0;
  for (let i = 0; i < 9; i++) {
    const t = (d[i] + (9 - i)) % 10;
    let u = (t * Math.pow(2, 9 - i)) % 9;
    if (t !== 0 && u === 0) u = 9;
    toplam += u;
  }
  return (10 - (toplam % 10)) % 10 === d[9];
}

export function tcKimlikGecerliMi(tc: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tc)) return false;
  const d = tc.split('').map(Number);
  const tekler = d[0] + d[2] + d[4] + d[6] + d[8];
  const ciftler = d[1] + d[3] + d[5] + d[7];
  const onuncu = (((tekler * 7) - ciftler) % 10 + 10) % 10;
  const onbirinci = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
  return d[9] === onuncu && d[10] === onbirinci;
}
