import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export const root=fileURLToPath(new URL('../',import.meta.url));

// Çıktı yalnız bu sürecin belleğinde. Normal Vite sunucusuna ve dist'e dokunulmaz.
export async function arayuz() {
    const result=await build({
        root,configFile:false,envDir:false,publicDir:false,logLevel:'error',
        build:{write:false,modulePreload:false},
        plugins:[{
            name:'yalniz-izole-arayuz',enforce:'pre',
            transform(code,id){
                const path=id.replaceAll('\\','/');
                if(path.endsWith('/src/api/axios.js')) code=code.replace('http://localhost:5001/api','/api');
                if(path.endsWith('/src/index.css')) return code.replace(/^@import url\([^\n]+/m,'');
                if(path.includes('/src/') && /\.jsx?$/.test(path)) return code.replaceAll('localStorage','sessionStorage');
            },
            transformIndexHtml:{order:'pre',handler:html=>html.replace(/<link\s+[^>]*https:\/\/fonts\.[^>]*>/g,'')}
        },react()]
    });
    const files=new Map();
    for(const item of result.output){
        const data=item.type==='chunk'?item.code:item.source;
        if(typeof data==='string'){
            assert.doesNotMatch(data,/localhost:5001|__cargolink_test|fonts\.googleapis|fonts\.gstatic/);
        }
        files.set('/'+item.fileName,data);
    }
    const html=String(files.get('/index.html'));
    const entry=html.match(/<script[^>]*src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/);
    assert.ok(entry && files.has(entry[1]));
    assert.match(files.get(entry[1]),/sessionStorage/);
    files.set('/index.html',html.replace(entry[0],'<script type="module" src="/yerel.js"></script>')
        .replace('<body>','<body><div style="background:#fffbeb;color:#78350f;padding:6px;text-align:center;font:14px system-ui">Yerel geliştirme · Geçici veriler · Gerçek belge yüklemeyin</div>'));
    // Normal AuthProvider başlamadan önce, yalnızca bu köken ve sekme için oturum aç.
    files.set('/yerel.js',`
        try {
            const r=await fetch('/api/oturum',{method:'POST',mode:'same-origin',redirect:'error'});
            if(!r.ok) throw Error();
            const {token,kullanici}=await r.json();
            sessionStorage.setItem('token',token);
            sessionStorage.setItem('kullanici',JSON.stringify(kullanici));
            await import('${entry[1]}');
        } catch {
            document.getElementById('root').textContent='Geçici yerel oturum açılamadı. Bağlantıyı yenileyin.';
        }
    `);
    return files;
}
