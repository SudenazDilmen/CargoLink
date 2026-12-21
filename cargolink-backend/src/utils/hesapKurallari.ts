// Hesap kapatma (pasifleştirme) kuralları. Hesaplar silinmez; geçmiş, finans ve belge kayıtları korunur.
export interface HesapDurumu {
  rol: string;
  aktifTasimaSayisi: number;     // eşleşmiş ve henüz tamamlanmamış işler (sahibi, taşıyıcısı veya atanan sürücüsü olarak)
  digerAktifUyeSayisi: number;   // şirket sahibiyse: şirketteki diğer aktif üyeler
  sonAktifAdminMi: boolean;
}

export function hesapKapatmaEngeli(d: HesapDurumu): string | null {
  if (d.rol === 'admin' && d.sonAktifAdminMi) return 'Son aktif yönetici hesabı kapatılamaz.';
  if (d.aktifTasimaSayisi > 0) return 'Devam eden taşımanız varken hesap kapatılamaz. Önce taşımaları tamamlayın.';
  if (d.digerAktifUyeSayisi > 0) return 'Şirketinizde aktif ekip üyeleri var. Önce ekibi çıkarın ya da şirket sahipliğini devredin.';
  return null;
}
