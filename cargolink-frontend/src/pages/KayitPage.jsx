import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { registerAPI, loginAPI } from '../api/auth.api';

const ARAC_TIPLERI = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];

export default function KayitPage() {
    const { register, handleSubmit, formState: { errors } } = useForm();
    const { girisYap } = useAuth();
    const navigate = useNavigate();
    const [yukleniyor, setYukleniyor] = useState(false);
    const [hata, setHata] = useState('');
    const hataKutusu = useRef(null);

    // Hata çıkınca kutuyu görünür alana getir (form uzun olduğunda sayfa aşağıda kalıyor)
    useEffect(() => {
        if (hata && hataKutusu.current) hataKutusu.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [hata]);
    const [seciliTur, setSeciliTur] = useState('');   // isveren | bireysel | kurumsal
    const seciliRol = seciliTur === 'isveren' ? 'isveren' : seciliTur ? 'tasiyici' : '';
    const aracGerekli = seciliTur === 'bireysel';   // bireysel taşıyıcının tek aracı vardır; kurumsal araçlarını kayıttan sonra ekler

    const onSubmit = async (data) => {
        setHata('');
        if (!seciliTur) {
            setHata('Lütfen hesap türü seçin.');
            return;
        }
        setYukleniyor(true);
        try {
            await registerAPI({
                ad: data.ad,
                soyad: data.soyad,
                email: data.email,
                sifre: data.sifre,
                telefon: data.telefon,
                rol: seciliRol,
                hesap_turu: seciliRol === 'tasiyici' ? seciliTur : undefined,
                sirket: seciliTur === 'kurumsal' ? {
                    unvan: data.sirket_unvan,
                    vergi_no: data.vergi_no,
                    vergi_dairesi: data.vergi_dairesi,
                    adres: data.sirket_adres,
                    yetki_belge_no: data.yetki_belge_no,
                } : undefined,
                ...(seciliTur === 'bireysel' ? { arac_tipi: data.arac_tipi, kapasite_ton: data.kapasite_ton, plaka: data.plaka } : {}),
            });

            const loginRes = await loginAPI({ email: data.email, sifre: data.sifre });
            const { kullanici, token } = loginRes.data.veri;
            girisYap(token, kullanici);
            // İşveren panele; bireysel taşıyıcı belgelerine; kurumsal taşıyıcı şirket araçlarını eklemeye yönlenir
            navigate(kullanici.rol === 'isveren' ? '/isveren' : '/belgelerim?ilk=1');   // taşıyıcıda kayıt, gerekli belgelerin yüklendiği 2. adımla sürer
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Kayıt başarısız. Tekrar deneyin.');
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
            <div className="relative flex flex-col justify-center w-full md:w-2/5 bg-white px-10 py-8 overflow-y-auto">
                <div className="absolute top-6 right-8 text-sm text-gray-400">
                    Zaten hesabınız var mı?{' '}
                    <Link to="/giris" className="text-cargo-400 font-semibold hover:underline">Giriş Yap</Link>
                </div>

                <p className="font-baloo text-gray-400 italic text-base mb-1">Hızlı ve kolay</p>
                <h2 className="font-baloo font-bold text-2xl text-cargo-300 mb-5">Hesap Oluştur</h2>

                {hata && (
                    <div ref={hataKutusu} role="alert" className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 mb-4">
                        {hata}
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit, () => setHata('Lütfen kırmızı işaretli alanları kontrol edin (zorunlu alanlar ve vergi no 10 haneli olmalı).'))} className="flex flex-col gap-3">

                    <div className="grid grid-cols-2 gap-3">
                        <input placeholder="Ad *"
                            className={inputClass(errors.ad)}
                            {...register('ad', { required: true })} />
                        <input placeholder="Soyad *"
                            className={inputClass(errors.soyad)}
                            {...register('soyad', { required: true })} />
                    </div>

                    <input placeholder="E-posta *" type="email"
                        className={inputClass(errors.email)}
                        {...register('email', { required: true })} />

                    <input placeholder="Telefon * (05XX XXX XXXX)"
                        className={inputClass(errors.telefon)}
                        {...register('telefon', { required: true })} />

                    <input placeholder="Şifre * (en az 6 karakter)" type="password"
                        className={inputClass(errors.sifre)}
                        {...register('sifre', { required: true, minLength: 6 })} />

                    {/* Hesap türü seçimi */}
                    <div>
                        <p className="text-sm font-medium text-gray-600 mb-2">Hesap Türü *</p>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { value: 'isveren', emoji: '🏢', label: 'İşveren', desc: 'Yük ilanı açarım' },
                                { value: 'bireysel', emoji: '🚛', label: 'Bireysel Taşıyıcı', desc: 'Kendi aracımla' },
                                { value: 'kurumsal', emoji: '🏭', label: 'Kurumsal Taşıyıcı', desc: 'Şirket / filo' },
                            ].map((tur) => (
                                <button
                                    key={tur.value}
                                    type="button"
                                    onClick={() => setSeciliTur(tur.value)}
                                    className={`flex flex-col items-center gap-1 p-2.5 border-2 rounded-xl cursor-pointer transition-all
                    ${seciliTur === tur.value
                                            ? 'border-cargo-300 bg-cargo-50'
                                            : 'border-gray-200 hover:border-cargo-200'}`}>
                                    <span className="text-xl">{tur.emoji}</span>
                                    <span className="text-xs font-semibold text-gray-800 text-center leading-tight">{tur.label}</span>
                                    <span className="text-[11px] text-gray-400 text-center">{tur.desc}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Kurumsal şirket alanları */}
                    {seciliTur === 'kurumsal' && (
                        <div className="bg-cargo-50 rounded-xl p-4 border border-cargo-200 space-y-3">
                            <p className="text-xs font-semibold text-cargo-600 uppercase tracking-wide">Şirket Bilgileri</p>
                            <input placeholder="Şirket unvanı *"
                                className={inputClass(errors.sirket_unvan)}
                                {...register('sirket_unvan', { required: seciliTur === 'kurumsal' })} />
                            <div className="grid grid-cols-2 gap-3">
                                <input placeholder="Vergi no (10 hane) *" maxLength={10} inputMode="numeric"
                                    className={inputClass(errors.vergi_no)}
                                    {...register('vergi_no', { required: seciliTur === 'kurumsal', pattern: /^\d{10}$/ })} />
                                {errors.vergi_no && <p className="col-span-2 -mt-1 text-xs text-red-500">Vergi numarası 10 haneli rakamlardan oluşmalı.</p>}
                                <input placeholder="Vergi dairesi *"
                                    className={inputClass(errors.vergi_dairesi)}
                                    {...register('vergi_dairesi', { required: seciliTur === 'kurumsal' })} />
                            </div>
                            <input placeholder="Şirket adresi"
                                className={inputClass(errors.sirket_adres)}
                                {...register('sirket_adres')} />
                            <input placeholder="Yetki belgesi no (K1/K2/…)"
                                className={inputClass(errors.yetki_belge_no)}
                                {...register('yetki_belge_no')} />
                            <p className="text-[11px] text-gray-500">Kayıttan sonra şirketinizin araçlarını hesabınızdan eklersiniz. K1 yetki, vergi levhası, ticaret sicil ve araç belgeleri yönetici tarafından onaylanınca hesap aktifleşir.</p>
                        </div>
                    )}

                    {/* Taşıyıcı ek alanlar */}
                    {aracGerekli && (
                        <div className="bg-cargo-50 rounded-xl p-4 border border-cargo-200 space-y-3">
                            <p className="text-xs font-semibold text-cargo-600 uppercase tracking-wide">Araç Bilgileri</p>
                            <select className={inputClass(errors.arac_tipi)}
                                {...register('arac_tipi', { required: aracGerekli })}>
                                <option value="">Araç Tipi Seçin *</option>
                                {ARAC_TIPLERI.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    placeholder="Kapasite (ton) *"
                                    type="number"
                                    min="0"
                                    step="0.1"
                                    className={inputClass(errors.kapasite_ton)}
                                    {...register('kapasite_ton', {
                                        required: aracGerekli,
                                        min: { value: 0, message: 'En az 0 olmalı' }
                                    })} />
                                <input
                                    placeholder="Plaka *"
                                    className={inputClass(errors.plaka)}
                                    {...register('plaka', { required: aracGerekli })} />
                            </div>
                        </div>
                    )}

                    {(seciliTur === 'bireysel' || seciliTur === 'kurumsal') && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                            <p className="mb-1 font-semibold">📎 Kayıt sonrası 2. adım: gerekli belgeler</p>
                            <p className="mb-2">Hesabınız oluşturulunca hemen şu belgeleri yüklemeniz istenir (PDF, JPG veya PNG). Belgeler yönetici onayından geçince hesabınız "Onaylı taşıyıcı" olur.</p>
                            {seciliTur === 'bireysel' ? (
                                <ul className="list-disc space-y-0.5 pl-5">
                                    <li>Sürücü ehliyeti ve SRC belgesi</li>
                                    <li>K1 yetki belgesi</li>
                                    <li>Araç ruhsatı, zorunlu trafik sigortası ve araç muayene belgesi</li>
                                    <li>İsteğe bağlı: psikoteknik, TIR karnesi</li>
                                </ul>
                            ) : (
                                <ul className="list-disc space-y-0.5 pl-5">
                                    <li>Vergi levhası ve ticaret sicil belgesi</li>
                                    <li>K1 yetki belgesi; ODY4 (uygulanabilir şartlarda)</li>
                                    <li>Her araç için ruhsat, trafik sigortası, muayene ve taşıt kartı (araçlarınızı ekledikçe)</li>
                                </ul>
                            )}
                        </div>
                    )}

                    <button type="submit" disabled={yukleniyor}
                        className="w-full bg-cargo-300 hover:bg-cargo-400 text-white font-baloo font-bold
              text-lg py-3 rounded-xl transition-all duration-200 disabled:opacity-60 mt-1">
                        {yukleniyor ? 'Hesap oluşturuluyor...' : 'Kayıt Ol'}
                    </button>
                </form>
            </div>
        </div>
    );
}