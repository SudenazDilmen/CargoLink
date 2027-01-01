import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

// SSR test sunucusu çalışan tarayıcı oturumunun Vite önbelleğini değiştirmemeli.
const server=await createServer({
    mode:'test', cacheDir:'node_modules/.vite-cargolink-test',
    optimizeDeps:{noDiscovery:true,include:[]},
    server:{middlewareMode:true,hmr:false},appType:'custom'
});
const {default:Panel,TalepFormu,TalepListesi,YukBilgileri,TestHavuzu}=await server.ssrLoadModule('/src/pages/Panel.jsx');
const {default:Navbar}=await server.ssrLoadModule('/src/components/Navbar.jsx');
const {YukTakibi}=await server.ssrLoadModule('/src/components/IlanSohbeti.jsx');
const {AuthContext}=await server.ssrLoadModule('/src/context/AuthContext.jsx');
test.after(()=>server.close());

function render(component,props,rol='isveren'){
    return renderToStaticMarkup(h(MemoryRouter,{initialEntries:['/'+rol]},
        h(AuthContext.Provider,{value:{kullanici:{rol}}},h(component,props))));
}

const arac={plaka:'42ABC42',tur:'Tir',ton:18,sahip:'firma-1'};
const g={...arac,id:'ilk',ad:'Örnek Firma',durum:'acik',cikis:'Konya',varis:'Bursa',bas:'2028-06-14',
    son:'2028-06-15',ton:4,yuk:'Cam ürün',aciklama:'Üst üste koymayın',yukFotografi:'data:image/png;base64,AAAA',fiyatlar:[]};

test('test havuzu iki tarafa da simülasyon olarak görünür, yalnız işveren yönetir',()=>{
    const anlasma={...g,durum:'anlasma',fiyatlar:[{fiyat:1500}]};
    const havuz={...anlasma,testTutar:'1500',testHavuzTarihi:g.bas};
    const bitti={...havuz,durum:'teslim',testAktarimTarihi:g.son};
    for(const rol of ['isveren','tasiyici']){
        const ekran=kayit=>render(TestHavuzu,{g:kayit,rol,bugun:g.son,yanit:()=>{}},rol);
        assert.equal(ekran(g),'');
        for(const is of [anlasma,havuz,bitti]){
            assert.match(ekran(is),/TEST \/ SİMÜLASYON/);
            assert.match(ekran(is),/Gerçek para alınmaz/);
            if(rol==='tasiyici') assert.doesNotMatch(ekran(is),/<button/);
        }
        assert.equal(ekran(anlasma).includes('Test ödemesini başlat'),rol==='isveren');
        assert.equal(ekran(havuz).includes('Sorunsuz teslim aldım'),rol==='isveren');
        assert.match(ekran(havuz),/sanal havuzda/);
        assert.match(ekran(bitti),/ödeme simülasyonu tamamlandı/);
        assert.doesNotMatch(ekran(bitti),/<button/);
        assert.match(ekran({...anlasma,durum:'teslim'}),/test ödemesi yapılmadı/);
    }
});

test('takipte taşıyıcı sırayla ilerler, işveren sadece okur ve gecikmeyi görür',()=>{
    const is={...g,durum:'anlasma'};
    const mesajlar=[];
    const ekran=(rol='tasiyici')=>render(YukTakibi,{g:is,rol,bugun:'2028-06-16',mesajlar});
    assert.match(ekran(),/Yüklemeyi başlat/);
    assert.match(ekran('isveren'),/Planlanan teslim tarihi geçti/);
    assert.doesNotMatch(ekran('isveren'),/<button/);
    const gonderim_tarihi='2028-06-15T09:00:00Z';
    mesajlar.push({takip:'yukleme',gonderim_tarihi},{takip:'gecikme',gonderim_tarihi,mesaj_metni:'30 dakika gecikme'});
    assert.match(ekran('isveren'),/30 dakika gecikme/);
    assert.match(ekran(),/Yola çıktım/);
    mesajlar.push({takip:'yolda',gonderim_tarihi});
    assert.match(ekran(),/Teslim edildiğini bildir/);
    mesajlar.push({takip:'teslim_bildirimi',gonderim_tarihi});
    assert.match(ekran('isveren'),/İşverenin teslim onayı bekleniyor/);
    assert.doesNotMatch(ekran(),/<button|Planlanan teslim tarihi geçti/);
});
test('işveren menüsünde beş hedef, taşıyıcı panelinde geçmiş bulunur',()=>{
    const html=render(Navbar);
    assert.doesNotMatch(html,/Taşıma Geçmişi|sayfa=gecmis/);
    assert.ok(render(Panel,{},'tasiyici').includes('/tasiyici?sayfa=gecmis'));
    for(const baslik of ['Ana Sayfa','Taşıyıcı ve Araç Bul','Taleplerim','Görüşmeler','Yardım'])
        assert.equal(html.split('>'+baslik+'</a>').length,2);
    assert.match(html,/href="\/isveren\?sayfa=gorusmeler"/);
});
test('şirkete özel talep arama değerleri olmadan açılır',()=>{
    const html=render(TalepFormu,{arac,sirket:g.ad,params:g,secenek:{sehirler:['Konya','Bursa'],turler:['Tir'],bugun:'2028-06-01'}});
    assert.ok(html.includes(g.ad) && html.includes(arac.plaka));
    for(const key of ['cikis','varis','bas','tur','ton','yuk','aciklama']) assert.ok(html.includes('name="'+key+'"'));
    assert.doesNotMatch(html,/selected=""|Cam ürün|2028-06-14|Üst üste koymayın|value="4"/);
    assert.match(html,/type="file"/);
});
test('taşıma geçmişi sadece teslimleri mevcut görüşmeye bağlar',()=>{
    const rows=[g,{...g,id:'ikinci',durum:'teslim',fiyatlar:[{fiyat:1000}]}];
    const arsiv={id:'arsiv',durum:'tamamlandi',cikis:'İzmir',varis:'Bursa',son:g.son,bedel:500,ton:3,yuk:'Gıda'};
    const gecmis=render(TalepListesi,{rows:[...rows,arsiv,{...g,id:'plan',durum:'anlasma'},{...g,id:'iptal',durum:'kapali'}],gecmis:true},'tasiyici');
    assert.ok(gecmis.includes('/tasiyici?sayfa=gorusmeler#ikinci'));
    assert.match(gecmis,/İzmir/);
    assert.doesNotMatch(gecmis,/#ilk|#plan|#iptal|#arsiv|isveren/);
    const tum=render(TalepListesi,{rows,gecmis:false});
    assert.ok(tum.includes('#ilk') && tum.includes('#ikinci'));
});
test('görüşme yük türü, açıklama, araç, miktar, tarih ve fotoğrafı gösterir',()=>{
    const html=render(YukBilgileri,{g});
    for(const deger of [g.yuk,g.aciklama,g.plaka,'4 ton','14.06.2028',g.yukFotografi]) assert.ok(html.includes(deger));
});
