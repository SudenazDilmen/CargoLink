// Kurumsal taşıyıcıda müşteri şirketin unvanını görür; kişi adı "yetkili" olarak ikincil kalır.
// teklif/takip nesnesi: { sirket?: { unvan, tur }, tasiyici?: { ad, soyad } } veya { sirket_unvan, ad, soyad }
export function tasiyiciGosterim(t) {
    if (!t) return { ana: 'Taşıyıcı', yetkili: null };
    const kisi = t.tasiyici ? `${t.tasiyici.ad} ${t.tasiyici.soyad}` : (t.ad ? `${t.ad} ${t.soyad || ''}`.trim() : '');
    const unvan = t.sirket?.tur === 'kurumsal' ? t.sirket.unvan : (t.sirket_unvan || null);
    return unvan ? { ana: unvan, yetkili: kisi || null } : { ana: kisi || 'Taşıyıcı', yetkili: null };
}
