const {readFileSync}=require('node:fs');
const {randomBytes}=require('node:crypto');
const {join}=require('node:path');
const express=require('express');
const bcrypt=require('bcryptjs');
const {require:ts}=require('tsx/cjs/api');

function kaynak(){
    const url=require('dotenv').parse(readFileSync(join(__dirname,'../.env'))).DATABASE_URL;
    const u=new URL(url);
    if(u.protocol!=='postgresql:'||u.host!=='127.0.0.1:5435'||u.pathname!=='/cargolink_db'||u.search||u.hash)
        throw Error('Yerel kaynak gerekli');
    return url;
}
function izin(){
    const {id,son}=JSON.parse(readFileSync(join(__dirname,'../node_modules/yerel-erisim.json'),'utf8').replace(/^\uFEFF/,''));
    if(process.env.NODE_ENV!=='development'||!/^[-a-f0-9]{36}$/.test(id)||!Number.isSafeInteger(son)||
        son<=Date.now()||son>Date.now()+86400000) throw Error('Yerel izin kapalı');
    return id;
}

function uygulama(){
    const id=izin(),url=kaynak();
    if(process.env.DATABASE_URL && process.env.DATABASE_URL!==url) throw Error('Farklı kaynak');
    process.env.DATABASE_URL=url;
    process.env.JWT_SECRET=randomBytes(32).toString('hex');
    process.env.DOTENV_CONFIG_PATH=join(__dirname,'no-env');
    const db=ts('../src/config/db.ts',__filename).default;
    const {filoRouter}=ts('../src/routes/filo.ts',__filename);
    const {ProfilController}=ts('../src/controllers/profilController.ts',__filename);
    return panel({db,filoRouter,ProfilController,id,izinli:()=>izin()===id&&kaynak()===url&&process.env.DATABASE_URL===url});
}

function panel({db,filoRouter,ProfilController,id,izinli}){
    const app=express();
    const where={id,aktif:true,rol:'tasiyici',basvuru:null};
    let anahtar,bitis;
    app.use((req,res,next)=>{
        res.set('Cache-Control','no-store');
        if(!izinli())return res.sendStatus(403);
        next();
    });
    app.post('/giris',express.json({limit:'16kb'}),async(req,res)=>{
        const {email,sifre}=req.body||{};
        if(typeof email!=='string'||typeof sifre!=='string'||!sifre)return res.sendStatus(403);
        const k=await db.kullanici.findFirst({where:{...where,email:email.trim()},
            select:{id:true,rol:true,ad:true,soyad:true,email:true,telefon:true,sifre_hash:true}});
        if(!k||!await bcrypt.compare(sifre,k.sifre_hash))return res.sendStatus(403);
        const {sifre_hash,...kullanici}=k;
        anahtar='yerel-'+randomBytes(32).toString('hex');
        bitis=Date.now()+4*3600000;
        res.json({basarili:true,veri:{kullanici,token:anahtar}});
    });
    async function kimlik(req,res,next){
        if(!anahtar||req.headers.authorization!=='Bearer '+anahtar||Date.now()>=bitis||
            !await db.kullanici.count({where}))return res.sendStatus(401);
        req.kullanici={id,rol:'tasiyici'};
        next();
    }
    app.use('/filo',filoRouter(kimlik,where));
    app.get('/profil',kimlik,ProfilController.getir);
    app.put('/profil',kimlik,express.json(),ProfilController.guncelle);
    app.use((_req,res)=>res.sendStatus(404));
    app.use((_err,_req,res,_next)=>res.sendStatus(503));
    return app;
}
module.exports=uygulama;
module.exports.panel=panel;
