import { Link } from 'react-router-dom';

const DURUM_STYLE = {
    aktif: 'bg-cargo-100 text-cargo-700',
    eslesti: 'bg-blue-100 text-blue-700',
    tamamlandi: 'bg-purple-100 text-purple-700',
    iptal: 'bg-red-100 text-red-700',
};

const DURUM_LABEL = {
    aktif: 'Aktif', eslesti: 'Eşleşti', tamamlandi: 'Tamamlandı', iptal: 'İptal',
};

export default function IlanKarti({ ilan }) {
    const tarih = (t) => t ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '—';
    const durum = ilan.durum?.toLowerCase();

    return (
        <Link to={`/ilanlar/${ilan.id}`}
            className="block bg-white border border-gray-100 rounded-2xl p-5
        hover:shadow-lg hover:border-cargo-200 transition-all duration-200 group">

            {/* Üst */}
            <div className="flex items-start justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-cargo-500
          transition-colors line-clamp-2 leading-snug">
                    {ilan.baslik}
                </h3>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${DURUM_STYLE[durum] || 'bg-gray-100 text-gray-600'}`}>
                    {DURUM_LABEL[durum] || durum}
                </span>
            </div>

            {/* Güzergah */}
            <div className="flex items-center gap-2 mb-3">
                <div className="flex-1 bg-cargo-50 rounded-lg px-3 py-2 text-center">
                    <p className="text-xs text-cargo-400 mb-0.5">Çıkış</p>
                    <p className="text-xs font-semibold text-gray-800 truncate">{ilan.cikis_sehri}</p>
                </div>
                <div className="text-cargo-300 text-lg">→</div>
                <div className="flex-1 bg-cargo-50 rounded-lg px-3 py-2 text-center">
                    <p className="text-xs text-cargo-400 mb-0.5">Varış</p>
                    <p className="text-xs font-semibold text-gray-800 truncate">{ilan.varis_sehri}</p>
                </div>
            </div>

            {/* Bilgi */}
            <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="bg-gray-50 rounded-lg p-2 text-center">
                    <p className="text-xs font-semibold text-cargo-500">{ilan.tonaj}t</p>
                    <p className="text-xs text-gray-400">Tonaj</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2 text-center">
                    <p className="text-xs font-semibold text-gray-700 truncate">{ilan.yuk_turu}</p>
                    <p className="text-xs text-gray-400">Tür</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2 text-center">
                    <p className="text-xs font-semibold text-green-600">
                        {ilan.beklenen_fiyat ? `₺${Number(ilan.beklenen_fiyat).toLocaleString('tr-TR')}` : '—'}
                    </p>
                    <p className="text-xs text-gray-400">Bütçe</p>
                </div>
            </div>

            {/* Alt */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                <span className="text-xs text-gray-400">📅 {tarih(ilan.yukleme_tarihi)}</span>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400">{ilan._count?.teklifler || 0} teklif</span>
                    <span className="text-xs font-medium text-gray-600">{ilan.isveren?.ad_soyad}</span>
                </div>
            </div>
        </Link>
    );
}