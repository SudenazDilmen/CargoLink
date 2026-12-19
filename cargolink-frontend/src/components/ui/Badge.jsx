const variants = {
    aktif: 'bg-slate-100 text-slate-900',
    eslesme: 'bg-blue-100 text-blue-800',
    tamamlandi: 'bg-purple-100 text-purple-800',
    iptal: 'bg-red-100 text-red-800',
    beklemede: 'bg-yellow-100 text-yellow-800',
    kabul: 'bg-slate-100 text-slate-900',
    red: 'bg-red-100 text-red-800',
    isveren: 'bg-orange-100 text-orange-800',
    tasiyici: 'bg-cyan-100 text-cyan-800',
    admin: 'bg-gray-100 text-gray-800',
    default: 'bg-gray-100 text-gray-700',
};

const labels = {
    aktif: 'Aktif', eslesme: 'Eşleşti', tamamlandi: 'Tamamlandı',
    iptal: 'İptal', beklemede: 'Beklemede', kabul: 'Kabul',
    red: 'Reddedildi', isveren: 'İşveren', tasiyici: 'Taşıyıcı', admin: 'Admin',
};

export default function Badge({ durum, label, className = '' }) {
    const key = durum?.toLowerCase() || 'default';
    const style = variants[key] || variants.default;
    const text = label || labels[key] || durum;

    return (
        <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${style} ${className}`}>
            {text}
        </span>
    );
}