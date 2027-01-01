export function kisiselBilgiler({ad,soyad,telefon}) {
    return { ad: ad.trim(), soyad: soyad.trim(), telefon: telefon.replace(/[\s()-]/g, '') };
}

export function alanHatalari(taslak) {
    const veri = kisiselBilgiler(taslak);
    const hatalar = {};
    for (const [alan, isim] of [['ad','Ad'],['soyad','Soyad']]) {
        if (!veri[alan]) hatalar[alan] = isim + ' boş bırakılamaz.';
        else if (veri[alan].length > 50) hatalar[alan] = isim + ' en fazla 50 karakter olabilir.';
    }
    if (!/^\+?\d{10,13}$/.test(veri.telefon)) hatalar.telefon = '10–13 rakam girin. Örneğin 05XX XXX XX XX.';
    return hatalar;
}

export function profilDurumu(profil, bilgi='') {
    return { profil, taslak:null, hatalar:{}, hata:'', bilgi, kaydediliyor:false };
}

export function profilReducer(state, olay) {
    switch (olay.tip) {
        case 'duzenle':
            return {...profilDurumu(state.profil), taslak:kisiselBilgiler(state.profil)};
        case 'degistir': {
            const taslak = {...state.taslak,[olay.alan]:olay.deger};
            const hatalar = {...state.hatalar};
            delete hatalar[olay.alan];
            return {...state,taslak,hatalar,hata:''};
        }
        case 'iptal':
            return state.kaydediliyor ? state : profilDurumu(state.profil, 'Değişiklikler iptal edildi.');
        case 'gecersiz':
            return {...state,hatalar:olay.hatalar,hata:''};
        case 'kaydet':
            return {...state,kaydediliyor:true,hatalar:{},hata:''};
        case 'basarili':
            return profilDurumu(olay.profil,'Kişisel bilgileriniz kaydedildi.');
        case 'hata':
            return {...state,kaydediliyor:false,hata:olay.mesaj};
        default:
            return state;
    }
}
