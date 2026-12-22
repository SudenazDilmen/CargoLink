// Şirket içi rol → menü/ekran yetkileri (sunucudaki izin matrisinin ekrandaki yansıması; asıl denetim sunucudadır)
export const sirketRolu = (k) => k?.sirket?.rol || null;
export const rolIn = (k, ...roller) => roller.includes(sirketRolu(k));

// Teklif şirket adına verilir: sahip, yönetici ve operasyon sorumlusu (sunucudaki 'teklif.ver' izni)
export const teklifVerebilir = (k) => k?.rol === 'tasiyici' && (!k.sirket || rolIn(k, 'sahip', 'yonetici', 'operasyon'));
export const odemeGorebilir = (k) => k?.rol === 'tasiyici' && (!k.sirket || rolIn(k, 'sahip', 'yonetici'));
export const surucuGorebilir = (k) => rolIn(k, 'sahip', 'yonetici', 'operasyon', 'filo_yoneticisi');
export const aracYonetebilir = (k) => rolIn(k, 'sahip', 'yonetici', 'operasyon', 'filo_yoneticisi');

// Girişten sonra gidilecek sayfa
export const anaSayfa = (k) => {
    if (k.rol === 'isveren') return '/isveren';
    if (k.rol === 'admin') return '/admin/belgeler';
    switch (sirketRolu(k)) {
        case 'surucu': return '/gorevlerim';
        case 'belge_sorumlusu': return '/belgelerim';
        case 'operasyon': return '/kurumsal';
        case 'filo_yoneticisi': return '/filo';
        case 'yonetici': return '/kurumsal';
        default: return k.hesap_turu === 'kurumsal_tasiyici' ? '/kurumsal' : '/tasiyici';
    }
};
