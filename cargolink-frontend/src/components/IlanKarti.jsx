import { Link } from 'react-router-dom';

const DURUM_STYLE = {
    aktif: 'bg-blue-50 text-slate-950',
    eslesti: 'bg-blue-100 text-blue-700',
    tamamlandi: 'bg-purple-100 text-purple-700',
    iptal: 'bg-red-100 text-red-700',
};

const DURUM_LABEL = {
    aktif: 'Aktif',
    eslesti: 'Eşleşti',
    tamamlandi: 'Tamamlandı',
    iptal: 'İptal',
};

export default function IlanKarti({ ilan }) {
    const tarih = (t) =>
        t
            ? new Date(t).toLocaleDateString('tr-TR', {
                day: 'numeric',
                month: 'short',
            })
            : '—';

    const durum = ilan.durum?.toLowerCase();

    return (
        <Link
            to={`/ilanlar/${ilan.id}`}
            className="group grid grid-cols-1 items-start gap-x-8 gap-y-3 rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:border-slate-500 hover:bg-slate-100 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
        >
            <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900 transition-colors group-hover:text-slate-900">
                        {ilan.baslik}
                    </h3>

                    <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${DURUM_STYLE[durum] || 'bg-gray-100 text-gray-600'}`}>
                        {DURUM_LABEL[durum] || durum}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold text-slate-900">
                        {ilan.cikis_sehri}
                    </span>
                    <span className="text-slate-600">→</span>
                    <span className="text-lg font-semibold text-slate-900">
                        {ilan.varis_sehri}
                    </span>
                </div>
            </div>

            {/* Sağ sütun: yük bilgileri */}
            <div className="grid grid-cols-3 gap-2">
                <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">
                        {ilan.tonaj}t
                    </p>
                    <p className="text-xs text-slate-600">Tonaj</p>
                </div>

                <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-700">
                        {ilan.yuk_turu}
                    </p>
                    <p className="text-xs text-slate-600">Tür</p>
                </div>

                <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-950">
                        {ilan.beklenen_fiyat
                            ? `₺${Number(ilan.beklenen_fiyat).toLocaleString('tr-TR')}`
                            : '—'}
                    </p>
                    <p className="text-xs text-slate-600">Bütçe</p>
                </div>
            </div>

            {/* Alt satır: iki sütunu da kaplar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 md:col-span-2">
                <span className="text-xs text-slate-600">
                    Yükleme: {tarih(ilan.yukleme_tarihi)}
                </span>

                <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs text-slate-600">
                        {ilan._count?.teklifler || 0} teklif
                    </span>
                    <span className="text-xs font-medium text-gray-600">
                        {ilan.isveren?.ad_soyad}
                    </span>
                    <span className="text-xs font-semibold text-slate-950 group-hover:underline">
                        İlanı incele →
                    </span>
                </div>
            </div>
        </Link>
    );
}