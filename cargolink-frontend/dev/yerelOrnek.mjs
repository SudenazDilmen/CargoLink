import { testGecisi } from '../../cargolink-backend/src/services/testHavuzu.ts';
import { gun } from '../../cargolink-backend/src/services/filo.ts';
import { takipMesaji } from '../../cargolink-backend/src/services/yukTakibi.ts';
import { randomUUID } from 'node:crypto';

const loopback = new Set(['::1','127.0.0.1','::ffff:127.0.0.1']);

export function ornekOlustur(isveren) {
    const bugun = gun();
    return {
        id:'yerel-test-1000', isveren, tasiyici:'yerel-test-tasiyici',
        ad:'TEST · Örnek Taşımacılık', plaka:'TEST-001', tur:'Tir',
        cikis:'Konya', varis:'Ankara', bas:bugun, son:bugun, sabitGidis:true,
        yuk:'TEST · Örnek paletli yük', ton:2, durum:'anlasma',
        fiyatlar:[{rol:'tasiyici',fiyat:1000}], mesajlar:[],
        testTutar:null, testHavuzTarihi:null, testAktarimTarihi:null
    };
}

function gorunenKayit(g) {
    const {isveren,...veri}=g;
    return {...veri,bugun:gun()};
}

async function takipBildir(req,g) {
    let body='';
    req.setEncoding('utf8');
    for await (const parca of req){
        body+=parca;
        if(body.length>2048) throw Object.assign(new Error(),{status:413});
    }
    let veri;
    try {veri=JSON.parse(body)} catch {throw Object.assign(new Error(),{status:400})}
    if(!veri?.tip) throw Object.assign(new Error(),{status:400});
    const bildirim=takipMesaji(g,{id:g.tasiyici,rol:'tasiyici'},g.mesajlar.map(m=>m.takip),veri.tip,veri.metin);
    if(bildirim) g.mesajlar.push({...bildirim,id:randomUUID(),gonderim_tarihi:new Date()});
}

// Bu eklenti yalnızca Vite geliştirme sunucusunda çalışır. Uygulama veritabanına yazmaz.
export function yerelOrnek() {
    return {
        name:'cargolink-yerel-ornek',
        apply: (config,env) => env.command==='serve' && env.mode==='development' && !env.isPreview,
        configureServer(server) {
            if(server.config.isProduction || server.config.mode!=='development') return;
            const ornekler = new Map();
            const oturumlar = new Map();
            server.middlewares.use('/__cargolink_test',async (req,res)=>{
                const yanit=(kod,veri)=>{
                    res.writeHead(kod,{'Content-Type':'application/json','Cache-Control':'no-store'});
                    res.end(JSON.stringify(veri));
                };
                const host=req.headers.host;
                if(!loopback.has(req.socket.remoteAddress) || !loopback.has(req.socket.localAddress) ||
                   !/^localhost:517[34]$/.test(host) || req.headers.origin!=='http://'+host ||
                   req.headers['sec-fetch-site']!=='same-origin' || req.method!=='POST') return yanit(403,null);
                const komut=req.url;
                try {
                    // Ayrı TEST anahtarı yalnız bu iki bellek işlemi için geçerlidir.
                    const anahtar=req.headers['x-cargolink-test'];
                    if(anahtar){
                        const oturum=oturumlar.get(anahtar);
                        if(!oturum || oturum.son<=Date.now() || req.headers.authorization ||
                            !['/tasiyici-oku','/tasiyici-takip'].includes(komut)) return yanit(403,null);
                        if(komut==='/tasiyici-takip') await takipBildir(req,oturum.g);
                        return yanit(200,gorunenKayit(oturum.g));
                    }
                    if(!req.headers.authorization?.startsWith('Bearer ')) return yanit(403,null);
                    if(!['/hazirla','/oku','/test_baslat','/teslim','/tasiyici-oturumu'].includes(komut)) return yanit(404,null);
                    // Kimlik yalnızca yerel CargoLink oturumundan gelir. İstek verisi kullanılmaz.
                    const profil=await fetch('http://127.0.0.1:5001/api/profil',{
                        headers:{Authorization:req.headers.authorization},redirect:'error',
                        signal:AbortSignal.timeout(4000)
                    });
                    if(!profil.ok) return yanit(403,null);
                    const kim=(await profil.json()).veri;
                    if(kim?.rol!=='isveren'||!kim.id) return yanit(403,null);
                    if(['/hazirla','/tasiyici-oturumu'].includes(komut) && !ornekler.has(kim.id)) ornekler.set(kim.id,ornekOlustur(kim.id));
                    const g=ornekler.get(kim.id);
                    if(!g) return yanit(komut==='/oku'?200:404,null);
                    if(komut==='/tasiyici-oturumu'){
                        for(const [key,item] of oturumlar) if(item.son<=Date.now()) oturumlar.delete(key);
                        const anahtar=randomUUID();
                        oturumlar.set(anahtar,{g,son:Date.now()+3600000});
                        return yanit(200,{anahtar,g:gorunenKayit(g)});
                    }
                    if(komut==='/test_baslat'||komut==='/teslim'){
                        const teslim=komut==='/teslim';
                        if(teslim && !g.testHavuzTarihi) return yanit(409,null);
                        const degisim=testGecisi(g,kim,{islem:teslim?'teslim':'test_baslat',deger:teslim});
                        if(degisim) Object.assign(g,degisim);
                    }
                    return yanit(200,gorunenKayit(g));
                } catch(e) {
                    return yanit([400,403,409,413].includes(e.status)?e.status:503,null);
                }
            });
        }
    };
}
