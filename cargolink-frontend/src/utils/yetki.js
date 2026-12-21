// Şirket içi rol → menü/ekran yetkileri (sunucudaki izin matrisinin ekrandaki yansıması; asıl denetim sunucudadır)
export const sirketRolu = (k) => k?.sirket?.rol || null;
export const rolIn = (k, ...roller) => roller.includes(sirketRolu(k));

export const teklifVerebilir = (k) => k?.rol === 'tasiyici' && (!k.sirket || k.sirket.rol === 'sahip');
export const aracYonetebilir = (k) => rolIn(k, 'sahip', 'yonetici', 'operasyon');

// Girişten sonra gidilecek sayfa
export const anaSayfa = (k) => {
    if (k.rol === 'isveren') return '/isveren';
    if (k.rol === 'admin') return '/admin/belgeler';
    switch (sirketRolu(k)) {
        case 'surucu': return '/gorevlerim';
        case 'belge_sorumlusu': return '/belgelerim';
        case 'operasyon': return '/filo';
        case 'yonetici': return '/sirket';
        default: return '/tasiyici';
    }
};
