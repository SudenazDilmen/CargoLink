import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { rolIcerikleri } from './rolIcerikleri';

const FAYDA_GORSELLERI = [
    '/cargolink-fayda-ekip.jpeg',
    '/cargolink-hakkimizda.jpeg',
    '/cargolink-fayda-rota.jpeg',
    '/cargolink-fayda-mesaj.jpeg',
];

const FAYDALAR = [
    ['Türkiye’de geliştirildi', 'Türk kurucuların geliştirdiği CargoLink, Türkiye’deki kara yolu taşımacılığının ihtiyaçlarına odaklanır.'],
    ['Taşıma ücretlerini karşılaştırın', 'Seçtiğiniz şirketlerden ayrı ayrı fiyat isteyin.'],
    ['Dönüş yolunu değerlendirin', 'Teslimat şehrinizdeki yeni yükler için fiyat talepleri alın.'],
    ['Taşıyıcınızı tanıyın', 'Araç fotoğraflarını ve işveren puanlarını inceleyin.'],
];

function faydayaGec(durum, yon) {
    return {
        aktifFayda: (durum.aktifFayda + yon + FAYDALAR.length) % FAYDALAR.length,
        oncekiFayda: durum.aktifFayda,
        yon,
        gecis: durum.gecis + 1,
    };
}

export default function AnaSayfa({ rol }) {
    const sayfa = rolIcerikleri[rol];
    const filo = rol === 'tasiyici';
    const faydalar = sayfa?.faydalar ?? FAYDALAR;
    const gorseller = rol === 'isveren' ? [2, 1, 0, 3] : [0, 1, 2, 3];

    useEffect(() => {
        if (!window.location.hash) window.scrollTo(0, 0);
    }, [rol]);

    const faydalarRef = useRef(null);
    const [{ aktifFayda, oncekiFayda, yon, gecis }, setFayda] = useState({ aktifFayda: 0, oncekiFayda: null, yon: 1, gecis: 0 });
    const [faydalarGorunuyor, setFaydalarGorunuyor] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => setFaydalarGorunuyor(entry.isIntersecting));
        observer.observe(faydalarRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!faydalarGorunuyor || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer = window.setTimeout(() => setFayda((durum) => faydayaGec(durum, 1)), 5000);
        return () => window.clearTimeout(timer);
    }, [gecis, faydalarGorunuyor]);

    const { kullanici, yukleniyor } = useAuth();
    const hedef = kullanici ? (kullanici.rol === 'tasiyici' ? '/tasiyici' : '/isveren') : '/giris';
    const eylem = kullanici ? 'Panelime Git' : 'Giriş Yap';
    const [yuklemeGorseliHazir, setYuklemeGorseliHazir] = useState(false);
    const headerRef = useRef(null);
    const heroRef = useRef(null);
    const [progress, setProgress] = useState(0);
    const [headerHeight, setHeaderHeight] = useState(0);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
        const header = headerRef.current;
        const hero = heroRef.current;
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

        const update = () => {
            const top = header.offsetHeight;
            const distance = hero.offsetHeight - hero.firstElementChild.offsetHeight;
            setHeaderHeight(top);
            setReducedMotion(motion.matches);
            setProgress(distance > 0
                ? Math.min(1, Math.max(0, (top - hero.getBoundingClientRect().top) / distance))
                : 1);
        };

        const resizeObserver = new ResizeObserver(update);
        resizeObserver.observe(header);
        resizeObserver.observe(hero);
        window.addEventListener('scroll', update, { passive: true });
        motion.addEventListener('change', update);
        update();

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener('scroll', update);
            motion.removeEventListener('change', update);
        };
    }, []);

    const asama = (baslangic, bitis) =>
        reducedMotion ? 1 : Math.max(0, Math.min(1, (progress - baslangic) / (bitis - baslangic)));

    const yukSahibi = asama(0.06, 0.22);
    const tasiyici = asama(0.14, 0.32);
    const baglanti = asama(0.32, 0.58);
    const eslesme = asama(0.58, 0.68);
    const baslik = asama(0.68, 0.78);
    const buton = asama(0.78, 0.88);

    return (
        <>
        <header ref={headerRef} className="border-b border-slate-200 bg-white px-4 py-3 sticky top-0 z-50 grid grid-cols-[auto_1fr] gap-y-3 lg:grid-cols-[1fr_auto_1fr] items-center">
            <Link to="/" className="font-baloo text-xl font-bold text-cargo-700">CargoLink</Link>
            <nav aria-label="Ana Menü" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:gap-x-6 sm:text-base col-span-2 row-start-2 justify-center lg:col-span-1 lg:row-start-auto">
                {!yukleniyor && (kullanici ? <Link to={hedef}>Panel</Link> :
                    Object.values(rolIcerikleri).map(({ yol, ad }) => (
                        <NavLink key={yol} to={yol} className="whitespace-nowrap aria-[current=page]:font-semibold aria-[current=page]:text-cargo-700">
                            {ad}
                        </NavLink>
                    ))
                )}
                <a href="#hakkimizda">Hakkımızda</a>
                <a href="#nasıl-çalisir">Nasıl Çalışır</a>
            </nav>
            <div className="flex items-center gap-3 justify-end">
                {!yukleniyor && (kullanici ? (
                    <Link to="/profil" className="rounded-lg bg-cargo-700 px-4 py-2 text-white transition-colors hover:bg-slate-700">
                        Profilim
                    </Link>
                ) : (
                    <>
                        <Link to="/giris">Giriş Yap</Link>
                        <Link to="/kayit" className="bg-cargo-700 text-white px-4 py-2 rounded-lg">Kayıt Ol</Link>
                    </>
                ))}
            </div>
        </header>
        <main>
            <section ref={heroRef} className="bg-slate-950 motion-safe:min-h-[175svh]">
                <div
                    className="relative flex items-end justify-center overflow-hidden px-4 pb-16 motion-safe:sticky"
                    style={{ top: headerHeight, height: 'calc(100svh - ' + headerHeight + 'px)' }}
                >
                    <video
                        src="/cargolink-hero.mp4"
                        muted
                        autoPlay
                        loop
                        playsInline
                        aria-hidden="true"
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-slate-950 to-transparent" />
                    <div className="relative z-10 w-full max-w-5xl text-center text-white">
                        <div className="grid grid-cols-[minmax(0,1fr)_minmax(2.5rem,1.4fr)_minmax(0,1fr)] items-center">
                            <div
                                className="row-start-1 rounded-xl border border-slate-400/50 bg-slate-950/80 px-2 py-3 text-left backdrop-blur-sm sm:px-5 sm:py-4"
                                style={{ opacity: yukSahibi, transform: 'translateX(' + (yukSahibi - 1) * 24 + 'px)' }}
                            >
                                <p className="text-sm font-semibold sm:text-lg">Yük Sahibi</p>
                                <p className="mt-1 text-xs text-slate-200 sm:text-sm">Araç bul</p>
                            </div>

                            <div className="relative col-start-2 row-start-1 h-0.5" aria-hidden="true">
                                <div className="h-full rounded-full bg-slate-200" style={{ width: baglanti * 100 + '%' }} />
                                <span
                                    className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
                                    style={{ left: baglanti * 100 + '%', opacity: baglanti > 0 ? 1 : 0 }}
                                />
                            </div>

                            <div
                                className="col-start-3 row-start-1 rounded-xl border border-slate-400/50 bg-slate-950/80 px-2 py-3 text-left backdrop-blur-sm sm:px-5 sm:py-4"
                                style={{ opacity: tasiyici, transform: 'translateX(' + (1 - tasiyici) * 24 + 'px)' }}
                            >
                                <p className="text-sm font-semibold sm:text-lg">Taşıyıcı</p>
                                <p className="mt-1 text-xs text-slate-200 sm:text-sm">Şirketini ekle</p>
                            </div>
                            <div className="pointer-events-none col-start-2 row-start-1 z-10 justify-self-center">
                                <span
                                    className="inline-block whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-950 sm:px-4 sm:text-sm"
                                    style={{ opacity: eslesme, transform: 'scale(' + (0.8 + eslesme * 0.2) + ')' }}
                                >
                                    ✓ Eşleşti
                                </span>
                            </div>
                        </div>

                        <div className="mt-6 sm:mt-12" style={{ opacity: baslik, transform: 'translateY(' + (1 - baslik) * 18 + 'px)' }}>
                            <h1 className="text-4xl font-bold sm:text-6xl">{sayfa?.baslik ?? 'CargoLink'}</h1>
                            <p className="mt-2 text-sm text-slate-200 sm:text-lg">{sayfa?.ozet ?? 'Yük sahibi ile taşıyıcıyı tek yerde buluşturur.'}</p>
                        </div>
                        <Link
                            to={hedef}
                            className="mt-5 inline-block rounded-full bg-white px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-slate-950"
                            style={{ opacity: buton, visibility: buton > 0 ? 'visible' : 'hidden', transform: 'translateY(' + (1 - buton) * 16 + 'px)' }}
                        >
                            {eylem}
                        </Link>
                    </div>
                </div>
            </section>
            <section aria-labelledby="neden-cargolink" className="bg-slate-50 px-6 py-16 text-slate-950 md:py-24">
                <div className="mx-auto max-w-[90rem]">
                    <div className="max-w-2xl">
                        <h2 id="neden-cargolink" className="text-3xl font-bold md:text-4xl">{sayfa ? sayfa.ad + ' için CargoLink' : 'Neden CargoLink?'}</h2>
                        <p className="mt-4 text-lg leading-relaxed text-slate-700">
                            {sayfa?.giris ?? 'Türkiye’de geliştirilen CargoLink, yük sahiplerini ve taşıyıcıları aynı platformda buluşturur.'}
                        </p>
                    </div>
                    <div
                        ref={faydalarRef}
                        className="mt-8"
                    >
                        <style>{`
                            @keyframes cargo-fayda-gir { from { transform: translateX(var(--fayda-giris)); } to { transform: translateX(0); } }
                            @keyframes cargo-fayda-cik { from { transform: translateX(0); } to { transform: translateX(var(--fayda-cikis)); } }
                        `}</style>
                        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 sm:gap-4">
                            <button type="button" aria-label="Önceki madde" aria-controls="cargolink-fayda"
                                onClick={() => setFayda((durum) => faydayaGec(durum, -1))}
                                className="grid h-10 w-10 place-items-center rounded-full border border-slate-300 bg-white text-lg text-slate-800 transition-colors hover:border-slate-500 hover:bg-slate-100 sm:h-12 sm:w-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                <span aria-hidden="true">‹</span>
                            </button>
                            <div id="cargolink-fayda" aria-live="off"
                                className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white"
                                style={{ '--fayda-giris': yon === 1 ? '100%' : '-100%', '--fayda-cikis': yon === 1 ? '-100%' : '100%' }}>
                                {faydalar.map(([baslik, aciklama], index) => {
                                    const aktif = index === aktifFayda;
                                    const cikiyor = index === oncekiFayda;
                                    const hareket = aktif && gecis > 0
                                        ? 'motion-safe:animate-[cargo-fayda-gir_450ms_ease-in-out_both]'
                                        : cikiyor
                                            ? 'invisible motion-safe:visible motion-safe:animate-[cargo-fayda-cik_450ms_ease-in-out_both]'
                                            : aktif ? '' : 'invisible';

                                    return (
                                        <div key={baslik + (aktif || cikiyor ? gecis : '')} aria-hidden={!aktif}
                                            className={'col-start-1 row-start-1 grid bg-white md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] ' + hareket}>
                                            <div className="flex flex-col justify-center p-5 sm:p-8 lg:p-12">
                                                <h3 className="text-xl font-semibold leading-snug sm:text-3xl">{baslik}</h3>
                                                <p className="mt-3 max-w-lg leading-relaxed text-slate-700 sm:text-lg">{aciklama}</p>
                                            </div>
                                            <div className="relative aspect-[3/2] min-w-0 overflow-hidden md:aspect-auto md:min-h-72 lg:min-h-96">
                                                <img src={FAYDA_GORSELLERI[gorseller[index]]} alt="" decoding="async"
                                                    className="absolute inset-0 h-full w-full object-cover object-center" />
                                                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white via-transparent to-transparent md:bg-gradient-to-r md:via-transparent" />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <button type="button" aria-label="Sonraki madde" aria-controls="cargolink-fayda"
                                onClick={() => setFayda((durum) => faydayaGec(durum, 1))}
                                className="grid h-10 w-10 place-items-center rounded-full border border-slate-300 bg-white text-lg text-slate-800 transition-colors hover:border-slate-500 hover:bg-slate-100 sm:h-12 sm:w-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                <span aria-hidden="true">›</span>
                            </button>
                        </div>
                        <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-700">
                            <span>{aktifFayda + 1} / {FAYDALAR.length}</span>
                        </div>
                    </div>
                </div>
            </section>

            <section id="nasıl-çalisir" aria-labelledby="nasil-calisir-baslik" className="scroll-mt-32 bg-slate-100 px-6 py-16 text-slate-950 md:scroll-mt-24 md:py-24">
                <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-2 md:gap-8">
                    <div className="md:col-start-2 md:row-start-1">
                        <h2 id="nasil-calisir-baslik" className="text-3xl font-bold leading-tight sm:text-4xl">CargoLink nasıl çalışır?</h2>
                        <ol className="mt-6 divide-y divide-slate-300">
                            {(sayfa?.adimlar ?? [
                                ['Rotanızı belirleyin', 'Şehirleri, araç türünü, yükü ve tarih aralığını girin.'],
                                ['Şirketleri inceleyin', 'Çıkış şehrinde olacak araçları karşılaştırın.'],
                                ['Fiyat isteyin', 'Seçtiğiniz şirketlerle ayrı ayrı pazarlık yapın.'],
                            ]).map(([baslik, aciklama], index) => (
                                <li key={baslik} className="flex items-start gap-4 py-4">
                                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">{index + 1}</span>
                                    <div>
                                        <h3 className="text-lg font-semibold">{baslik}</h3>
                                        <p className="mt-1 leading-relaxed text-slate-700">{aciklama}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <figure className="rounded-2xl bg-gradient-to-b from-slate-100 via-slate-200 to-slate-300 p-4 text-slate-950 sm:p-8 md:col-start-1 md:row-start-1 md:bg-gradient-to-l md:from-slate-100 md:via-slate-200 md:to-slate-300">
                        <figcaption className="mb-4 text-sm font-semibold text-slate-700">{filo ? 'Örnek fiyat görüşmesi' : 'Örnek fiyat karşılaştırması'}</figcaption>
                        <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-950 shadow-sm">
                            <p className="text-sm font-medium text-slate-600">Paletli yük · 12 ton</p>
                            <p className="mt-2 text-xl font-bold sm:text-2xl">Konya → İstanbul</p>
                            <dl className="mt-5 divide-y divide-slate-200 border-t border-slate-200">
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                                    <dt className="text-slate-700">{filo ? 'İlk fiyatınız' : 'Taşıyıcı teklifi 1'}</dt>
                                    <dd className="font-semibold">{filo ? '₺19.200' : '₺18.500'}</dd>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3">
                                    <dt className="text-slate-700">{filo ? 'İşverenin karşı fiyatı' : 'Taşıyıcı teklifi 2'}</dt>
                                    <dd className="font-semibold">{filo ? '₺18.500' : '₺19.200'}</dd>
                                </div>
                            </dl>
                        </div>
                    </figure>
                </div>
            </section>

            {!sayfa && <section aria-label="CargoLink istatistikleri" className="bg-slate-950 px-6 py-8 text-white min-h-[55svh] md:min-h-[70svh] flex flex-col justify-center">
                    <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 md:items-center">
                    <div>
                        <h2 className="text-2xl font-bold md:text-3xl">
                            Büyüyen bir taşıma ağı
                        </h2>
                        <p className="mt-2 text-slate-300">
                            Yük sahiplerini ve taşıyıcıları aynı platformda buluşturuyoruz.
                        </p>
                    </div>

                    <div>
                        <div className="grid grid-cols-2 gap-4 text-center">
                            <div>
                                <p className="text-3xl font-bold text-slate-100">50 bin+</p>
                                <p className="mt-1 text-sm text-slate-200">Kayıtlı araç</p>
                            </div>

                            <div className="border-l border-slate-700">
                                <p className="text-3xl font-bold text-slate-100">10 bin+</p>
                                <p className="mt-1 text-sm text-slate-200">Kayıtlı taşıyıcı</p>
                            </div>
                        </div>
                        <p className="mt-3 text-center text-xs text-slate-400">Demo verisi</p>
                    </div>
                </div>
            </section>}
            <section id="hakkimizda" aria-labelledby="hakkimizda-baslik" className="scroll-mt-32 bg-white text-slate-950 md:scroll-mt-24 md:py-24">
                <div className="grid md:grid-cols-2">
                    <div className="flex flex-col justify-center px-6 py-12 md:py-20 md:pl-[max(2rem,calc((100vw-72rem)/2))] md:pr-10">
                        <h2 id="hakkimizda-baslik" className="max-w-xl text-3xl font-bold leading-tight sm:text-4xl">
                            Türkiye’de yük sahipleriyle taşıyıcıları buluşturuyoruz
                        </h2>
                        <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-700">
                            Yük sahipleri, taşıyıcı şirketlerin filolarını inceleyip fiyat isteyebilir.
                            Taşıyıcılar şirketlerini tanıtıp gelen talepleri yanıtlayabilir.
                        </p>
                        <Link to={hedef} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 font-semibold text-white transition-colors hover:bg-slate-700">
                            {eylem} <span aria-hidden="true">→</span>
                        </Link>
                    </div>
                    <div className="relative min-h-64 md:min-h-[28rem]">
                        <img src="/cargolink-hakkimizda.jpeg" alt="Tırın yanında bir taşıma evrakını inceleyen iki kişi"
                            loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover" />
                        <div aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-10
                                        bg-gradient-to-b from-white to-transparent
                                        md:inset-y-0 md:left-0 md:right-auto md:h-auto
                                        md:w-1/4 md:bg-gradient-to-r" />
                    </div>
                </div>
            </section>

            <section aria-labelledby="yuk-bul-baslik" className="bg-gradient-to-b from-slate-950 to-slate-900 px-6 py-14 text-white md:py-20">
                <div className="mx-auto grid max-w-6xl items-center gap-8 md:gap-12 md:[&:has(img:not([hidden]))]:grid-cols-2">
                    <div className="max-w-xl">
                        <h2 id="yuk-bul-baslik" className="text-3xl font-bold leading-tight md:text-4xl">{sayfa?.vurgu[0] ?? 'Bir sonraki yükünüzü bulun'}</h2>
                        <p className="mt-4 max-w-md text-base leading-relaxed text-slate-200 md:text-lg">
                            {sayfa?.vurgu[1] ?? 'Şirketinizi tanıtın, araçlarınızın özelliklerini ve fotoğraflarını ekleyin.'}
                        </p>
                        <Link to={hedef} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 font-semibold text-slate-950 transition-colors hover:bg-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                            {eylem} <span aria-hidden="true">→</span>
                        </Link>
                    </div>
                        <img
                            src={sayfa ? (filo ? '/cargolink-fayda-ekip.jpeg' : '/cargolink-fayda-mesaj.jpeg') : '/cargolink-yukleme.webp'}
                            alt={sayfa ? '' : 'Depoda tıra paletli yük yerleştiren forklift'}
                            hidden={!yuklemeGorseliHazir}
                            onLoad={() => setYuklemeGorseliHazir(true)}
                            decoding="async"
                            className="aspect-[3/2] w-full rounded-2xl object-cover"
                        />
                </div>
            </section>
            <section className="bg-white">
                <div className="grid md:grid-cols-2">
                    <div className="flex flex-col justify-center px-6 py-12 md:py-20 md:pl-[max(2rem,calc((100vw-72rem)/2))] md:pr-10">
                        <h2 className="text-3xl font-bold text-slate-950">
                            {sayfa?.donus[0] ?? 'Daha az yolculuk, daha fazla kazanç'}
                        </h2>
                        <p className="mt-4 text-lg leading-relaxed text-slate-700">
                            {sayfa?.donus[1] ?? 'Anlaşmalı aracınız teslimat gününde varış şehrinden yola çıkacak yükler için de listelenir.'}
                        </p>
                    </div>
                    <div className="relative min-h-64 md:min-h-[28rem]">
                        <img
                            src="/cargolink-bos-donus.webp"
                            alt="Depo önündeki yolda CargoLink logolu bir tır"
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                        />

                        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white to-transparent md:inset-y-0 md:left-0 md:right-auto md:h-auto md:w-1/4 md:bg-gradient-to-r" />
                    </div>
                </div>

            </section>

            <section className="bg-slate-950">
                <div className="grid md:grid-cols-2">
                    <div className="flex flex-col justify-center px-6 py-12 md:col-start-2 md:row-start-1 md:py-20 md:pl-10 md:pr-[max(2rem,calc((100vw-72rem)/2))]">
                        <h2 className="text-3xl font-bold text-white">
                            Görüşmeleriniz size özel
                        </h2>

                        <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-200">
                            {sayfa?.gizlilik ?? 'Fiyat talebinizi yalnızca seçtiğiniz şirket görür. İşveren profiliniz taşıyıcılara gösterilmez.'}
                        </p>
                    </div>

                    <div className="relative min-h-64 md:col-start-1 md:row-start-1 md:min-h-[28rem]">
                        <img
                            src="/cargolink-kisisel-veriler.webp"
                            alt="CargoLink dorsesinin görüldüğü ofiste bilgisayarla çalışan kişi"
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                        />

                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-12
                                        bg-gradient-to-b from-slate-950 to-transparent
                                        md:inset-y-0 md:left-auto md:right-0 md:h-auto
                                        md:w-[18%] md:bg-gradient-to-l"
                        />
                    </div>
                </div>
            </section>

            <section className="bg-white">
                <div className="grid md:grid-cols-2">
                    <div className="flex flex-col justify-center px-6 py-12 md:py-20 md:pl-[max(2rem,calc((100vw-72rem)/2))] md:pr-10">
                        <h2 className="text-3xl font-bold text-slate-950">
                            {sayfa?.son?.[0] ?? 'Şirket belgelerinizi saklayın'}
                        </h2>

                        <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-700">
                            {sayfa?.son?.[1] ?? 'Taşıyıcı panelinden PDF veya görsel yükleyebilirsiniz. Yüklediğiniz belgeler şirket sayfanızda yayımlanmaz.'}
                        </p>
                    </div>

                    <div className="relative min-h-64 md:min-h-[28rem]">
                        <img
                            src="/cargolink-tasiyici-basvuru.webp"
                            alt="CargoLink tırının yanında taşıma evrakını inceleyen iki kişi"
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover"
                        />

                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-10
                                    bg-gradient-to-b from-white to-transparent
                                    md:inset-y-0 md:left-0 md:right-auto md:h-auto
                                    md:w-1/5 md:bg-gradient-to-r"
                        />
                    </div>
                </div>
            </section>

            <section id="sik-sorulan-sorular" aria-labelledby="sss-baslik" className="scroll-mt-32 bg-slate-50 px-6 py-20 text-slate-950 md:py-28">
                <div className="mx-auto max-w-6xl md:grid md:grid-cols-[1fr_1.65fr] md:gap-14">
                    <h2 id="sss-baslik" className="text-3xl font-bold md:text-4xl">Sık sorulan sorular</h2>
                    <div className="mt-7 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white md:mt-0">
                        {(sayfa?.sorular ?? [
                            ['Araç nasıl bulurum?', 'İşveren panelinde rota ve yük bilgilerinizi girip uygun araçları arayın.'],
                            ['Filomu nasıl eklerim?', 'Taşıyıcı panelinde araç sayısını girip her aracın bilgilerini kaydedin.'],
                            ['Fiyatları nerede görebilirim?', 'Panelinizdeki Görüşmeler bölümünü açın.'],
                        ]).map(([soru, cevap]) => (
                            <details key={soru} className="group">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-4 font-semibold transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700 [&::-webkit-details-marker]:hidden">
                                    {soru}
                                    <span aria-hidden="true" className="text-xl text-slate-600 group-open:rotate-45 motion-safe:transition-transform">+</span>
                                </summary>
                                <p className="px-5 pb-5 leading-relaxed text-slate-700">{cevap}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>
        </main>
        <footer className="border-t border-slate-800 bg-slate-950 px-6 py-14 text-slate-300">
            <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
                <div>
                    <Link to="/" className="font-baloo text-2xl font-bold text-white hover:underline">CargoLink</Link>
                    <p className="mt-3 max-w-xs text-sm leading-relaxed">Yük sahipleri ve taşıyıcılar için araç arama ve fiyat görüşmesi platformu.</p>
                </div>
                <nav aria-label="CargoLink hakkında" className="flex flex-col items-start gap-3 text-sm">
                    <p className="font-semibold text-white">CargoLink hakkında</p>
                    <a href="#hakkimizda" className="hover:text-white hover:underline">Hakkımızda</a>
                    <a href="#nasıl-çalisir" className="hover:text-white hover:underline">Nasıl Çalışır</a>
                    <a href="#sik-sorulan-sorular" className="hover:text-white hover:underline">Sık Sorulan Sorular</a>
                </nav>
                <nav aria-label="Hızlı bağlantılar" className="flex flex-col items-start gap-3 text-sm">
                    <p className="font-semibold text-white">Hızlı bağlantılar</p>
                    <Link to={hedef} className="hover:text-white hover:underline">Panel</Link>
                    {!yukleniyor && (kullanici ? (
                        <Link to="/profil" className="hover:text-white hover:underline">Profilim</Link>
                    ) : (
                        <Link to="/kayit" className="hover:text-white hover:underline">Kayıt Ol</Link>
                    ))}
                </nav>
            </div>
        </footer>
        </>
    );
}
