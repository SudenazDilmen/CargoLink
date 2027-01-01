import {createRequire} from 'node:module';
import {resolve} from 'node:path';

export function yerelGiris(){
    return {
        name:'yerel-giris',
        apply:(_,env)=>env.command==='serve' && env.mode==='development' && !env.isPreview,
        configureServer(server){
            let app;
            const loopback=['::1','127.0.0.1','::ffff:127.0.0.1'];
            server.middlewares.use('/__yerel', (req,res,next)=>{
                const adres=server.httpServer?.address();
                if(process.env.NODE_ENV!=='development'||server.config.isProduction||
                   !loopback.includes(adres?.address)||adres.port!==5173||
                   !loopback.includes(req.socket.remoteAddress)||req.headers.host!=='localhost:5173'||
                   req.headers['sec-fetch-site']!=='same-origin'||req.headers.forwarded||
                   Object.keys(req.headers).some(k=>k.startsWith('x-forwarded-'))||
                   (req.method!=='GET'||req.headers.origin) && req.headers.origin!=='http://localhost:5173'){
                    res.statusCode=403;return res.end();
                }
                try{
                    app??=createRequire(import.meta.url)(resolve(server.config.root,'../cargolink-backend/dev/yerelGiris.cjs'))();
                    app(req,res,next);
                }catch{
                    res.statusCode=503;res.end();
                }
            });
        }
    };
}
