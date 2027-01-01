// Yalnız bu bilgisayarda: node --import tsx dev/izole.mjs --yerel
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as bekle } from 'node:timers/promises';
import express from 'express';
import { arayuz, root } from '../../cargolink-frontend/dev/izoleArayuz.mjs';

const dizin=fileURLToPath(new URL('../',import.meta.url));
const sure=4*60*60*1000;
const son=Date.now()+sure;
const host='127.0.0.1';
const ad='cargolink-izole-'+randomUUID();
const dbAdi='cargolink_gecici';
const sockets=new Set(), sunucular=[];
let container,db,kapanis=false,asama='başlangıç';

function docker(args,extra={}){
    return execFileSync('docker',['--context','desktop-linux',...args],{
        encoding:'utf8',windowsHide:true,stdio:'pipe',timeout:30000,...extra
    }).trim();
}
async function dinle(server,port){
    await new Promise((resolve,reject)=>{
        server.once('error',reject);
        server.listen(port,host,resolve);
    });
    sunucular.push(server);
    return server.address().port;
}

async function kapat(code=0){
    if(kapanis)return;
    kapanis=true;
    for(const s of sunucular) s.close();
    await db?.$disconnect().catch(()=>{});
    for(const s of sockets) s.destroy();
    if(container){
        try {docker(['stop','--time','5',container])}
        catch { console.error('Geçici kapsayıcı zaten kapanmış olabilir.'); }
    }
    process.exit(code);
}
process.once('SIGINT',()=>kapat());
process.once('SIGTERM',()=>kapat());
setTimeout(()=>kapat(),sure).unref();

async function veritabani(){
    asama='yerel Docker';
    const endpoint=docker(['context','inspect','desktop-linux','--format','{{.Endpoints.docker.Host}}']);
    assert.equal(endpoint,'npipe:////./pipe/dockerDesktopLinuxEngine');
    const parola=randomBytes(32).toString('hex');
    // Ağ yok, port yayını yok, bağlı disk yok. Süre sonunda uygulama durmasa da PostgreSQL kapanır.
    container=docker(['run','--rm','--pull=never','-d','--name',ad,'--network','none','--log-driver','none',
        '--tmpfs','/var/lib/postgresql/data:rw,size=256m','-e','POSTGRES_PASSWORD','-e','POSTGRES_DB='+dbAdi,
        '--entrypoint','sh','postgres:15-alpine','-c',
        '(sleep 14400; kill -TERM 1) & exec docker-entrypoint.sh postgres -c listen_addresses=127.0.0.1'],
        {env:{...process.env,POSTGRES_PASSWORD:parola}});
    assert.match(container,/^[0-9a-f]{64}$/);
    asama='izolasyon kontrolü';
    const bilgi=JSON.parse(docker(['inspect','--format','{{json .HostConfig}}',container]));
    assert.equal(bilgi.NetworkMode,'none');
    assert.equal(Object.keys(bilgi.PortBindings||{}).length,0);
    assert.ok(bilgi.Tmpfs['/var/lib/postgresql/data']);
    asama='geçici PostgreSQL';
    for(let n=0;n<40;n++){
        try {docker(['exec',container,'pg_isready','-h',host,'-U','postgres','-d',dbAdi]);break}
        catch {if(n===39)throw Error();await bekle(400)}
    }
    // Kalıcı projedeki hiçbir veritabanı URL'sini veya anahtarı kullanma.
    const bridge=createServer(socket=>{
        sockets.add(socket);
        const child=spawn('docker',['--context','desktop-linux','exec','-i',container,'nc',host,'5432'],
            {windowsHide:true,stdio:['pipe','pipe','ignore']});
        socket.on('error',()=>socket.destroy());
        socket.on('close',()=>{sockets.delete(socket);child.kill()});
        child.on('error',()=>socket.destroy());
        child.stdin.on('error',()=>socket.destroy());
        child.stdout.on('error',()=>socket.destroy());
        child.stdout.pipe(socket).pipe(child.stdin);
    });
    const port=await dinle(bridge,0);
    process.env.DATABASE_URL='postgresql://postgres:'+parola+'@'+host+':'+port+'/'+dbAdi+'?sslmode=disable&connection_limit=5';
    process.env.JWT_SECRET=randomBytes(48).toString('hex');
    process.env.DOTENV_CONFIG_PATH=join(dizin,'dev','no-env-'+randomUUID());
    asama='boş şema';
    const sql=execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','diff',
        '--from-empty','--to-schema-datamodel','prisma/schema.prisma','--script'],
        {cwd:dizin,encoding:'utf8',windowsHide:true,stdio:'pipe',timeout:30000});
    assert.match(sql,/CREATE TABLE "Gorusme"/);
    docker(['exec','-i',container,'psql','-U','postgres','-d',dbAdi,'-v','ON_ERROR_STOP=1','-1'],{input:sql});
    asama='bağımsız bağlantı';
    db=(await import('../src/config/db.ts')).default;
    const [kontrol]=await db.$queryRaw`SELECT current_database() AS ad, host(inet_server_addr()) AS ip`;
    assert.deepEqual(kontrol,{ad:dbAdi,ip:host});
    assert.equal(await db.kullanici.count(),0);
    console.log('İzolasyon doğrulandı:',ad,'ağ yok, tmpfs, PostgreSQL köprüsü',host,port);
}

async function hesaplar(){
    const kaydet=(rol,ad,soyad,telefon)=>db.kullanici.create({data:{
        rol,ad,soyad,telefon,email:rol+'@example.invalid',sifre_hash:'!',aktif:true
    },select:{id:true,rol:true}});
    const isveren=await kaydet('isveren','Yerel','Yük Sahibi','00000000001');
    const tasiyici=await kaydet('tasiyici','Caner49','Taşıyıcı','00000000002');
    await db.sirket.create({data:{
        id:tasiyici.id,ad:'Kurgusal Rota Lojistik',tanitim:'Yerel geliştirme için kurgusal yurt içi taşımacılık şirketi.',
        belgeler:[],araclar:{create:{plaka:'KURGU49',tur:'Tir',sehir:'Konya',ton:20,
        ozellik:'Tenteli kasa, paletli kuru yük',fotograflar:[]}}
    }});
    assert.equal(await db.tasiyiciBasvuru.count(),0);
    assert.equal(await db.tasiyiciProfil.count(),0);
    return {isveren,tasiyici};
}

async function panel(port,kim,tasiyici,files){
    const {filoRouter}=await import('../src/routes/filo.ts');
    const {ProfilController}=await import('../src/controllers/profilController.ts');
    const app=express();
    const origin='http://'+host+':'+port;
    const oturumlar=new Set();
    const kimlik=async(req,res,next)=>{
        if(!oturumlar.has(req.headers.authorization)||Date.now()>=son||
            !await db.kullanici.count({where:{...kim,aktif:true}})) return res.sendStatus(401);
        req.kullanici={...kim};
        next();
    };
    app.disable('x-powered-by');
    app.use((req,res,next)=>{
        res.set('Cache-Control','no-store');
        res.set('Content-Security-Policy',"default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
        res.set('Cross-Origin-Resource-Policy','same-origin');
        if(req.socket.remoteAddress!==host || req.headers.host!==host+':'+port ||
           (req.headers.origin && req.headers.origin!==origin) ||
           (req.method!=='GET' && req.headers.origin!==origin)) return res.sendStatus(403);
        next();
    });
    app.post('/api/oturum',async(req,res)=>{
        if(req.headers['sec-fetch-site']!=='same-origin'||Date.now()>=son) return res.sendStatus(403);
        const kullanici=await db.kullanici.findFirst({where:{...kim,aktif:true},
            select:{id:true,ad:true,soyad:true,email:true,telefon:true,rol:true}});
        if(!kullanici) return res.sendStatus(403);
        const token=randomBytes(32).toString('hex');
        if(oturumlar.size>=64) oturumlar.delete(oturumlar.values().next().value);
        oturumlar.add('Bearer '+token);
        res.json({token,kullanici});
    });
    app.use('/api/filo',filoRouter(kimlik,{...tasiyici,aktif:true}));
    app.get('/api/profil',kimlik,ProfilController.getir);
    app.put('/api/profil',kimlik,express.json(),ProfilController.guncelle);
    app.use('/api',(_,res)=>res.sendStatus(404));
    app.get(['/giris','/kayit'],(_,res)=>res.type('html').send(
        '<meta charset="utf-8"><p>Yerel geliştirme ortamı · Geçici oturum</p><a href="/'+kim.rol+'">Paneli yeniden aç</a>'));
    app.use((req,res,next)=>{
        const data=files.get(req.path);
        if(data && req.method==='GET') return res.type(req.path.endsWith('.css')?'css':req.path.endsWith('.html')?'html':'js').send(data);
        next();
    });
    app.use(express.static(join(root,'public'),{dotfiles:'deny',index:false}));
    app.get(['/','/profil','/isveren','/tasiyici','/yuk-sahipleri','/tasiyicilar'],(_,res)=>res.type('html').send(files.get('/index.html')));
    app.use((_err,_req,res,_next)=>res.status(500).json({mesaj:'Yerel işlem tamamlanamadı.'}));
    const {createServer}=await import('node:http');
    await dinle(createServer(app),port);
    return origin;
}

async function dogrula(isveren,tasiyici){
    async function kontrol(origin,path,status,token,post=false,source=origin){
        const r=await fetch(origin+path,{method:post?'POST':'GET',headers:{
            Origin:source,'Sec-Fetch-Site':'same-origin',...(token?{Authorization:'Bearer '+token}:{})
        },redirect:'error'});
        assert.equal(r.status,status,path);
        if(r.ok) return r.headers.get('content-type').includes('application/json')?r.json():r.text();
    }
    const i=await kontrol(isveren,'/api/oturum',200,null,true);
    const t=await kontrol(tasiyici,'/api/oturum',200,null,true);
    assert.equal(t.kullanici.ad,'Caner49');
    assert.equal(i.kullanici.rol,'isveren');
    assert.equal(t.kullanici.rol,'tasiyici');
    for(const [origin,hesap,diger] of [[isveren,i,t],[tasiyici,t,i]]){
        assert.match(await kontrol(origin,'/'+hesap.kullanici.rol,200),/yerel.js/);
        assert.equal((await kontrol(origin,'/api/profil',200,hesap.token)).veri.rol,hesap.kullanici.rol);
        await kontrol(origin,'/api/profil',401,diger.token);
        await kontrol(origin,'/api/oturum',403,null,true,'http://localhost:5173');
        await kontrol(origin,'/api/auth/register',404,null,true);
        assert.deepEqual(await kontrol(origin,'/api/filo/gorusme',200,hesap.token),[]);
    }
    await kontrol(isveren,'/api/filo/sirket',403,i.token);
    await kontrol(tasiyici,'/api/filo/sirketler',403,t.token);
    const sirket=await kontrol(tasiyici,'/api/filo/sirket',200,t.token);
    const {bugun}=await kontrol(isveren,'/api/filo/secenekler',200,i.token);
    const params=new URLSearchParams({cikis:'Konya',varis:'Ankara',tur:'Tir',bas:bugun,son:bugun,ton:'5',yuk:'Palet'});
    const sonuc=await kontrol(isveren,'/api/filo/sirketler?'+params,200,i.token);
    assert.equal(sonuc.length,1);
    assert.equal(sonuc[0].ad,sirket.ad);
    assert.equal(sonuc[0].araclar[0].plaka,'KURGU49');
    for(const model of ['gorusme','anlasma','teklif','ilan','odeme','mesaj','belge','tasiyiciBasvuru'])
        assert.equal(await db[model].count(),0);
    console.log('İki rol, normal paneller, arama, yetki ayrımı ve boş başlangıç doğrulandı.');
}

try {
    assert.equal(process.argv[2],'--yerel');
    assert.ok(!process.env.NODE_ENV||process.env.NODE_ENV==='development');
    asama='arayüz';
    process.chdir(root);
    const files=await arayuz();
    process.chdir(dizin);
    process.env.NODE_ENV='development';
    await veritabani();
    asama='kurgu';
    const {isveren,tasiyici}=await hesaplar();
    asama='yerel sunucular';
    const adresI=await panel(5185,isveren,tasiyici,files);
    const adresT=await panel(5186,tasiyici,tasiyici,files);
    asama='rol testleri';
    await dogrula(adresI,adresT);
    console.log('HAZIR',adresI+'/isveren',adresT+'/tasiyici','Bitiş',new Date(son).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'}));
} catch(e) {
    console.error('Durdu:',asama,e.code,e.status,e.stack?.split('\n').filter(s=>s.includes('izole.mjs:')).slice(-2));
    await kapat(1);
}
