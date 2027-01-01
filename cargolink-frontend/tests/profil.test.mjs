import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { profilDurumu, profilReducer, kisiselBilgiler, alanHatalari } from '../src/pages/profilDuzenleme.js';

const server=await createServer({
    mode:'test',cacheDir:'node_modules/.vite-profil-test',appType:'custom',
    optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false}
});
test.after(()=>server.close());
const {ProfilIcerigi}=await server.ssrLoadModule('/src/pages/ProfilPage.jsx');
const ekran=durum=>renderToStaticMarkup(h(MemoryRouter,{},h(ProfilIcerigi,{durum})));

for(const rol of ['isveren','tasiyici']){
    const profil={rol,ad:'İpek',soyad:'Öztürk',telefon:'05551234567',email:'test@example.invalid',
        sirket:rol==='tasiyici'?{ad:'Test Filosu',aracSayisi:3}:null};
    const ac=()=>profilReducer(profilDurumu(profil),{tip:'duzenle'});
    const yaz=(s,alan,deger)=>profilReducer(s,{tip:'degistir',alan,deger});

    test(rol+' · kimlik, bağlantılar ve sabit e-posta',()=>{
        const html=ekran(profilDurumu(profil));
        assert.match(html,/İpek Öztürk/);
        assert.match(html,/E-posta adresi değiştirilemez/);
        assert.doesNotMatch(html,/<input|onaylı|doğrulandı/i);
        assert.ok(html.includes('href="/'+rol+'"'));
        assert.equal(html.includes('3 kayıtlı araç'),rol==='tasiyici');
        assert.equal(html.includes('Taşıma geçmişi'),rol==='tasiyici');
        assert.deepEqual(Object.keys(kisiselBilgiler(profil)),['ad','soyad','telefon']);
        assert.equal(ekran(ac()).match(/<input/g).length,3);
        assert.doesNotMatch(ekran(ac()),/name="email"/);
    });
    test(rol+' · hatalı giriş, kayıt hatası ve iptal',()=>{
        let s=yaz(yaz(yaz(ac(),'ad','  '),'soyad','z'.repeat(51)),'telefon','123!');
        const hatalar=alanHatalari(s.taslak);
        assert.deepEqual(Object.keys(hatalar),['ad','soyad','telefon']);
        s=profilReducer(s,{tip:'gecersiz',hatalar});
        assert.equal(ekran(s).match(/aria-invalid="true"/g).length,3);
        s=yaz(s,'ad','Taslak');
        s=profilReducer(s,{tip:'hata',mesaj:'Telefon kullanımda.'});
        assert.match(ekran(s),/Telefon kullanımda/);
        assert.match(ekran(s),/value="Taslak"/);
        const iptal=profilReducer(s,{tip:'iptal'});
        assert.deepEqual(iptal.profil,profil);
        assert.doesNotMatch(ekran(iptal),/Taslak|Telefon kullanımda/);
        assert.match(ekran(iptal),/iptal edildi/);
    });
    test(rol+' · kaydetme ve geri bildirim',()=>{
        let s=yaz(yaz(ac(),'ad',' Deniz '),'telefon','+90 (555) 123-45-67');
        assert.deepEqual(alanHatalari(s.taslak),{});
        const veri=kisiselBilgiler(s.taslak);
        assert.equal(veri.telefon,'+905551234567');
        s=profilReducer(s,{tip:'kaydet'});
        assert.match(ekran(s),/Kaydediliyor/);
        assert.equal(profilReducer(s,{tip:'iptal'}),s);
        s=profilReducer(s,{tip:'basarili',profil:{...profil,...veri}});
        assert.match(ekran(s),/Deniz Öztürk/);
        assert.match(ekran(s),/kaydedildi/);
        assert.equal(s.taslak,null);
    });
    test(rol+' · dar ekranlarda üretilen CSS ve uzun değerler',async()=>{
        const html=ekran({...ac(),profil:{...profil,ad:'A'.repeat(50),email:'b'.repeat(80)+'@example.invalid'}});
        assert.match(html,/break-all/);
        assert.match(html,/break-words/);
        const {root}=await postcss([tailwindcss({content:[{raw:html,extension:'html'}]})]).process('@tailwind utilities;',{from:undefined});
        const grids=[...html.matchAll(/class="([^"]*grid-cols-1[^"]*)"/g)].map(m=>m[1].split(' '));
        assert.equal(grids.length,2);
        for(const width of [320,375,430,768,1024]){
            const cols=grids.map(classes=>{
                let kolonlar;
                root.walkDecls('grid-template-columns',d=>{
                    const rule=d.parent;
                    const min=Number(rule.parent.params?.match(/(\d+)px/)?.[1]||0);
                    const sinif=rule.selector.slice(1).replaceAll('\\2c ',',').replaceAll('\\','');
                    if(width>=min && classes.includes(sinif)) kolonlar=d.value;
                });
                assert.ok(kolonlar);
                return kolonlar.startsWith('repeat(1,')?1:2;
            });
            assert.deepEqual(cols,[width<1024?1:2,width<640?1:2]);
        }
    });
}
