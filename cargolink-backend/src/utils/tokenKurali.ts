// Token'ın hâlâ geçerli olup olmadığına karar verir. Saf fonksiyon: veritabanına dokunmaz, test edilebilir.
export type TokenKarari = { gecerli: true } | { gecerli: false; durum: 401 | 403; mesaj: string };

export function tokenKarari(
  token: { tv?: number },
  kullanici: { aktif: boolean; token_surumu: number } | null
): TokenKarari {
  if (!kullanici) return { gecerli: false, durum: 401, mesaj: 'Oturum geçersiz. Lütfen yeniden giriş yapın.' };
  if (!kullanici.aktif) return { gecerli: false, durum: 403, mesaj: 'Hesabınız pasif durumda.' };
  // tv olmayan eski token'lar sürüm 0 sayılır; sürüm artırılınca hepsi geçersiz olur
  if ((token.tv ?? 0) !== kullanici.token_surumu) {
    return { gecerli: false, durum: 401, mesaj: 'Oturumunuz sonlandırıldı. Lütfen yeniden giriş yapın.' };
  }
  return { gecerli: true };
}
