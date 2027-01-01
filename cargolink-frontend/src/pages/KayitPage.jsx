import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import TasiyiciBasvurusu from '../components/TasiyiciBasvurusu';
import { registerAPI, loginAPI, basvuruGuncelleAPI } from '../api/auth.api';


export default function KayitPage() {
    const { register, handleSubmit, formState: { errors } } = useForm({shouldUnregister:true});
    const { girisYap } = useAuth();
    const navigate = useNavigate();
    const [yukleniyor, setYukleniyor] = useState(false);
    const [hata, setHata] = useState('');
    const [seciliRol, setSeciliRol] = useState('');

    const [basvuru,setBasvuru] = useState({tip:''});
    const [sonuc,setSonuc] = useState(null);
    const [mevcut,setMevcut] = useState(false);
    const tasiyici = seciliRol==='tasiyici';
    const onSubmit = async (data) => {
        setHata('');
        if (!seciliRol) {
            setHata('Lütfen hesap türü seçin.');
            return;
        }
        setYukleniyor(true);
        try {
            if(tasiyici){
                if(!basvuru.tip) return setHata('Başvuru türünü seçin.');
                const istek = mevcut ? basvuruGuncelleAPI : registerAPI;
                const yanit=await istek({...data,rol:seciliRol,basvuru});
                setSonuc(yanit.data);
                setBasvuru({tip:''});
                return;
            }
            await registerAPI({
                ad: data.ad,
                soyad: data.soyad,
                email: data.email,
                sifre: data.sifre,
                telefon: data.telefon,
                rol: seciliRol,
            });

            const loginRes = await loginAPI({ email: data.email, sifre: data.sifre });
            const { kullanici, token } = loginRes.data.veri;
            girisYap(token, kullanici);
            navigate(kullanici.rol === 'isveren' ? '/isveren' : '/tasiyici');
        } catch (err) {
            setHata(err.response?.status===413?'Başvuru boyutu sınırı aşıldı. Başvuru kaydedilmedi.':err.response?.data?.mesaj || 'Kayıt başarısız. Tekrar deneyin.');
        } finally {
            setYukleniyor(false);
        }
    };

    const inputClass = (err) =>
        `w-full px-4 py-3 rounded-xl border-2 outline-none text-sm transition-all bg-cargo-50
    ${err ? 'border-red-400' : 'border-gray-100 focus:border-cargo-300'}`;

    return (
        <div className="flex h-screen w-full overflow-hidden">

            {/* SOL */}
            <div className="hidden md:flex flex-col justify-between flex-1 relative overflow-hidden"
                style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 50%, #020617 100%)' }}>
                <div className="absolute top-[-80px] left-[-80px] w-80 h-80 bg-white/10 rounded-full" />
                <div className="absolute bottom-[-60px] right-[-60px] w-64 h-64 bg-white/10 rounded-full" />

                <div className="relative z-10 pt-16 px-12">
                    <div className="flex items-center gap-2 mb-8">
                        <div className="w-8 h-8 bg-white/30 rounded-lg flex items-center justify-center">
                            <span className="text-white font-bold text-xs">CL</span>
                        </div>
                        <span className="text-white font-baloo font-bold text-2xl">CargoLink</span>
                    </div>
                    <h2 className="font-baloo text-white text-4xl font-bold leading-tight">
                        Türkiye'nin<br />Lojistik Ağına<br />Katılın
                    </h2>
                    <p className="text-white/70 mt-4 text-base">
                        Binlerce işveren ve taşıyıcı CargoLink'te buluşuyor.
                    </p>
                </div>

                <div className="relative z-10 px-12 pb-16 space-y-3">
                    {[
                        { num: '2.4K+', label: 'Aktif Taşıyıcı' },
                        { num: '850+', label: 'İşveren' },
                        { num: '12K+', label: 'Tamamlanan İş' },
                    ].map((s) => (
                        <div key={s.label}
                            className="flex items-center gap-4 bg-white/15 rounded-xl px-4 py-3 border border-white/20">
                            <span className="font-baloo font-bold text-white text-xl">{s.num}</span>
                            <span className="text-white/80 text-sm">{s.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* SAĞ */}
            <div className="relative flex flex-col w-full md:w-2/5 bg-white px-5 sm:px-10 py-8 overflow-y-auto">
                <div className="mb-6 text-right text-sm text-gray-500">
                    Zaten hesabınız var mı?{' '}
                    <Link to="/giris" className="text-cargo-400 font-semibold hover:underline">Giriş Yap</Link>
                </div>

                <p className="font-baloo text-gray-400 italic text-base mb-1">CargoLink · Yurt içi taşıma</p>
                <h2 className="font-baloo font-bold text-2xl text-cargo-300 mb-5">{tasiyici?'Taşıyıcı Başvurusu':'Hesap Oluştur'}</h2>



                {sonuc ? <div role="status" className="space-y-4 rounded-xl bg-amber-50 p-5 text-sm text-amber-950">
                    <strong>{sonuc.mesaj}</strong>
                    {sonuc.veri.eksikler.length>0 && <ul className="list-disc pl-4">{sonuc.veri.eksikler.map(x=><li key={x}>{x}</li>)}</ul>}
                    <Link className="block underline" to="/giris">Başvuru durumunu giriş ekranından kontrol et</Link>
                    <button className="underline" onClick={()=>{setSonuc(null);setMevcut(true)}}>Başvuruyu yeniden düzenle</button>
                </div> : <form onSubmit={handleSubmit(onSubmit,()=>setHata("Zorunlu alanları kontrol edin."))} className="flex flex-col gap-3">
                    {/* Rol seçimi */}
                    <div>
                        <p className="text-sm font-medium text-gray-600 mb-2">Hesap Türü *</p>
                        <div className="grid grid-cols-2 gap-3">
                            {[
                                { value: 'isveren', emoji: '🏢', label: 'İşveren', desc: 'Taşıyıcı ararım' },
                                { value: 'tasiyici', emoji: '🚛', label: 'Taşıyıcı', desc: 'Filomu eklerim' },
                            ].map((rol) => (
                                <button
                                    key={rol.value}
                                    type="button"
                                    aria-pressed={seciliRol===rol.value} onClick={() => {if(seciliRol!==rol.value){setSeciliRol(rol.value);setMevcut(false);setHata('');setBasvuru({tip:''})}}}
                                    className={`flex flex-col items-center gap-1.5 p-3 border-2 rounded-xl cursor-pointer transition-all
                    ${seciliRol === rol.value
                                            ? 'border-cargo-300 bg-cargo-50'
                                            : 'border-gray-200 hover:border-cargo-200'}`}>
                                    <span className="text-xl">{rol.emoji}</span>
                                    <span className="text-sm font-semibold text-gray-800">{rol.label}</span>
                                    <span className="text-xs text-gray-400">{rol.desc}</span>
                                </button>
                            ))}
                        </div>
                    </div>


                    {tasiyici && <label className="text-sm"><input type="checkbox" checked={mevcut} onChange={e=>setMevcut(e.target.checked)}/> Mevcut CargoLink hesabımla başvurumu güncelliyorum</label>}
                    {mevcut && <p className="text-sm text-slate-600">CargoLink e-postanızı ve şifrenizi girin. Tüm başvuru bilgilerini yeniden girmeniz gerekir. Yeni bilgiler önceki başvurunun yerini alır.</p>}

                    {!mevcut && <div className="grid grid-cols-2 gap-3">
                        <input placeholder="Ad *"
                            className={inputClass(errors.ad)}
                            {...register('ad', { required: true })} />
                        <input placeholder="Soyad *"
                            className={inputClass(errors.soyad)}
                            {...register('soyad', { required: true })} />
                    </div>}

                    <input placeholder="E-posta *" type="email"
                        className={inputClass(errors.email)}
                        {...register('email', { required: true })} />

                    {!mevcut && <input placeholder="Telefon * (05XX XXX XXXX)"
                        className={inputClass(errors.telefon)}
                        {...register('telefon', { required: true })} />}

                    <input placeholder={mevcut?"Mevcut CargoLink şifresi":"CargoLink şifresi * (en az 6 karakter)"} type="password"
                        className={inputClass(errors.sifre)}
                        {...register('sifre', { required: true, minLength: mevcut?1:6 })} />

                    {tasiyici && <TasiyiciBasvurusu basvuru={basvuru} setBasvuru={setBasvuru}/>}
                    {hata && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{hata}</p>}
                    <button type="submit" disabled={yukleniyor}
                        className="w-full bg-cargo-300 hover:bg-cargo-400 text-white font-baloo font-bold
              text-lg py-3 rounded-xl transition-all duration-200 disabled:opacity-60 mt-1">
                        {yukleniyor ? 'Gönderiliyor…' : tasiyici ? (mevcut?'Başvuruyu güncelle':'Başvuru gönder') : 'Kayıt Ol'}
                    </button>
                </form>}
            </div>
        </div>
    );
}