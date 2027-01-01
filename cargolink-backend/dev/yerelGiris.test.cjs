const test=require('node:test');
const assert=require('node:assert/strict');
const bcrypt=require('bcryptjs');
const uygulama=require('./yerelGiris.cjs');

test('Üretimde yerel uygulama başlatılamaz',()=>{
    process.env.NODE_ENV='production';
    assert.throws(()=>uygulama());
});
test('Yalnız izinli aktif taşıyıcı, gerçek parola denetimi ve her istekte yeniden kontrol',async t=>{
    const id='a';
    const hesap={id,aktif:true,rol:'tasiyici',basvuru:null,email:'a@example.invalid',sifre_hash:bcrypt.hashSync('ornek',4)};
    const esles=({where})=>Object.entries(where).every(([k,v])=>hesap[k]===v);
    const db={kullanici:{findFirst:q=>esles(q)?hesap:null,count:q=>Number(esles(q))}};
    let izin=true;
    const getir=(req,res)=>res.json(req.kullanici);
    const app=uygulama.panel({id,db,izinli:()=>izin,filoRouter:kimlik=>kimlik,ProfilController:{getir,guncelle:getir}});
    const server=app.listen(0,'127.0.0.1');
    t.after(()=>server.close());
    await require('node:events').once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port;
    const giris=(sifre,email=hesap.email)=>fetch(url+'/giris',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,sifre,rol:'isveren'})});
    assert.equal((await giris('yanlış')).status,403);
    assert.equal((await giris('ornek','b@example.invalid')).status,403);
    const {veri}=await (await giris('ornek')).json();
    assert.equal(veri.kullanici.sifre_hash,undefined);
    const profil=()=>fetch(url+'/profil',{headers:{Authorization:'Bearer '+veri.token}});
    assert.deepEqual(await (await profil()).json(),{id,rol:'tasiyici'});
    for(const [alan,deger] of Object.entries({id:'b',rol:'isveren',aktif:false,basvuru:{durum:'beklemede'}})){
        const eski=hesap[alan]; hesap[alan]=deger;
        assert.equal((await profil()).status,401);
        assert.equal((await giris('ornek')).status,403);
        hesap[alan]=eski;
    }
    izin=false;
    assert.equal((await profil()).status,403);
});
