// Çalıştırma: backend'in mevcut tsx aracıyla --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { yerelOrnek } from '../dev/yerelOrnek.mjs';

test('üretim, önizleme ve derlemede örnek kapalı',()=>{
    const plugin=yerelOrnek();
    const dev={command:'serve',mode:'development'};
    assert.equal(plugin.apply({},dev),true);
    for(const fark of [{isPreview:true},{command:'build'},{mode:'production'}])
        assert.equal(plugin.apply({},{...dev,...fark}),false);
    plugin.configureServer({config:{isProduction:true,mode:'development'}});
});

test('TEST taşıyıcı oturumu yalnız kendi örneğinde takip yapar ve ödeme durumunu değiştirmez', async t=>{
    let route;
    yerelOrnek().configureServer({config:{mode:'development'},middlewares:{use:(_,fn)=>{route=fn}}});
    const isveren={authorization:'Bearer test-isveren'};
    let kim={rol:'isveren',id:'yerel-ilk'};
    t.mock.method(globalThis,'fetch',async (url,options)=>{
        assert.equal(url,'http://127.0.0.1:5001/api/profil');
        assert.equal(options.headers.Authorization,isveren.authorization);
        return {ok:true,json:async()=>({veri:kim})};
    });
    async function call(url,auth,data={}){
        const req=Readable.from([Buffer.from(JSON.stringify(data))]);
        Object.assign(req,{url,method:'POST',socket:{localAddress:'::1',remoteAddress:'::1'},
            headers:{host:'localhost:5173',origin:'http://localhost:5173','sec-fetch-site':'same-origin',...auth}});
        let status,body;
        await route(req,{writeHead:s=>{status=s},end:b=>{body=JSON.parse(b)}});
        return {status,body};
    }
    assert.equal((await call('/tasiyici-oturumu',{})).status,403);
    const ilk=(await call('/hazirla',isveren)).body;
    const {anahtar,g}=(await call('/tasiyici-oturumu',isveren)).body;
    assert.ok(anahtar);
    assert.deepEqual(g,ilk);
    assert.ok(!('isveren' in g));
    const firma={'x-cargolink-test':anahtar};
    for(const yol of ['/oku','/hazirla','/test_baslat','/teslim','/tasiyici-oturumu'])
        assert.equal((await call(yol,firma)).status,403);
    assert.equal((await call('/tasiyici-oku',{'x-cargolink-test':'gecersiz'})).status,403);
    assert.equal((await call('/tasiyici-takip',isveren,{tip:'yukleme'})).status,404);
    const bildir=tip=>call('/tasiyici-takip',firma,{tip,metin:'TEST 15 dakika'});
    assert.equal((await bildir('yolda')).status,409);
    assert.equal((await bildir('teslim')).status,400);
    for(const tip of ['yukleme','yukleme','gecikme','yolda','teslim_bildirimi'])
        assert.equal((await bildir(tip)).status,200);
    const son=(await call('/oku',isveren)).body;
    assert.deepEqual(son,(await call('/tasiyici-oku',firma)).body);
    assert.deepEqual(son.mesajlar.map(m=>m.takip),['yukleme','gecikme','yolda','teslim_bildirimi']);
    assert.ok(son.mesajlar.every(m=>m.gonderim_tarihi));
    assert.equal(son.durum,'anlasma');
    assert.equal(son.testHavuzTarihi,null);
    assert.equal(son.testAktarimTarihi,null);
    assert.equal((await bildir('gecikme')).status,409);
    kim={rol:'isveren',id:'yerel-ikinci'};
    assert.equal((await call('/hazirla',isveren)).body.mesajlar.length,0);
    assert.equal((await call('/tasiyici-oku',firma)).body.mesajlar.length,4);
    const now=Date.now();
    t.mock.method(Date,'now',()=>now+3600001);
    assert.equal((await call('/tasiyici-oku',firma)).status,403);
});

test('örnek yerel işverenle sınırlı, tekrar hazırlamada ödeme ve teslim yok',async t=>{
    let route;
    yerelOrnek().configureServer({config:{mode:'development'},middlewares:{use:(path,fn)=>{route=fn}}});
    const headers={host:'localhost:5173',origin:'http://localhost:5173','sec-fetch-site':'same-origin',authorization:'Bearer fixture'};
    const socket={localAddress:'::1',remoteAddress:'::1'};
    let kim={rol:'isveren',id:'örnek-bir'};
    t.mock.method(globalThis,'fetch',async url=>{
        assert.equal(url,'http://127.0.0.1:5001/api/profil');
        return {ok:true,json:async()=>({veri:kim})};
    });
    async function call(url,extra={}){
        let status,body;
        await route({url,headers,socket,method:'POST',...extra},{
            writeHead:s=>{status=s},end:data=>{body=JSON.parse(data)}
        });
        return {status,body};
    }
    assert.equal((await call('/hazirla',{socket:{...socket,remoteAddress:'192.0.2.1'}})).status,403);
    assert.equal((await call('/hazirla',{headers:{...headers,origin:'http://localhost:5174'}})).status,403);
    const ilk=await call('/hazirla');
    assert.equal(ilk.status,200);
    assert.match(ilk.body.ad,/TEST/);
    assert.equal(ilk.body.fiyatlar[0].fiyat,1000);
    assert.equal(ilk.body.durum,'anlasma');
    assert.equal(ilk.body.testHavuzTarihi,null);
    assert.equal(ilk.body.testAktarimTarihi,null);
    assert.deepEqual(await call('/hazirla'),ilk);
    kim={rol:'isveren',id:'örnek-iki'};
    assert.equal((await call('/oku')).body,null);
    kim={rol:'tasiyici',id:'örnek-bir'};
    assert.equal((await call('/hazirla')).status,403);
});
