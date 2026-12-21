export function plakaNormalize(plaka: unknown): string {
  return String(plaka ?? '').toUpperCase().replace(/\s+/g, ' ').trim();
}

export function plakaGecerliMi(plaka: string): boolean {
  // Esnek biçim: harf/rakam/tire/boşluk, 5-15 karakter, en az bir rakam ve bir harf
  return /^[0-9A-Z -]{5,15}$/.test(plaka) && /\d/.test(plaka) && /[A-Z]/.test(plaka);
}
