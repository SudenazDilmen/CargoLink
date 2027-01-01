export async function ornek(komut) {
    const token=localStorage.getItem('token');
    if(!token) throw new Error('Yerel işveren oturumu gerekli.');
    const r=await fetch('/__cargolink_test/'+komut,{
        method:'POST',mode:'same-origin',redirect:'error',headers:{Authorization:'Bearer '+token}
    });
    if(!r.ok) throw new Error('Yerel TEST görüşmesine erişilemedi. Oturumu ve geliştirme sunucusunu kontrol edin.');
    return r.json();
}

