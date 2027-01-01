// Platformdaki yük türleri: işveren filtreler, taşıyıcı profilinde hangilerini taşıdığını beyan eder.
export const YUK_TURLERI = ['Tekstil', 'Elektronik', 'Gıda', 'Makine', 'İnşaat', 'Kimya', 'Mobilya', 'Diğer'] as const;
export type YukTuru = typeof YUK_TURLERI[number];
export const yukTuruGecerliMi = (v: unknown): v is YukTuru => typeof v === 'string' && (YUK_TURLERI as readonly string[]).includes(v);
