import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { suruculerAPI, surucuGuncelleAPI } from '../api/sirket.api';
import { rolIn } from '../utils/yetki';

const SINIFLAR = ['B', 'C', 'CE', 'C1', 'C1E', 'D', 'DE'];
const EHLIYET = {
    yok: ['Ehliyet bilgisi yok', 'bg-slate-100 text-slate-700'],
    gecerli: ['Ehliyet geçerli', 'bg-emerald-100 text-emerald-800'],
    yaklasiyor: ['Ehliyet süresi yaklaşıyor', 'bg-amber-100 text-amber-900'],
    dolmus: ['Ehliyet süresi dolmuş', 'bg-red-100 text-red-800'],
};

export default function SuruculerPage() {
    const { kullanici } = useAuth();
    const yonetebilir = rolIn(kullanici, 'sahip', 'yonetici', 'operasyon');
    const [liste, setListe] = useState(null);
    const [duzen, setDuzen] = useState(null);   // { uye_id, ehliyet_sinifi, ehliyet_gecerlilik }
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');

    const yukle = useCallback(async () => {
        try { setListe((await suruculerAPI()).data.veri); }
        catch (e) { setHata(e.response?.data?.mesaj || 'Sürücüler alınamadı.'); }
    }, []);
    useEffect(() => { yukle(); }, [yukle]);

    const kaydet = async (veri, uyeId) => {
        setHata(''); setBilgi('');
        try { await surucuGuncelleAPI(uyeId, veri); setDuzen(null); setBilgi('Sürücü bilgileri güncellendi.'); await yukle(); }
        catch (e) { setHata(e.response?.data?.mesaj || 'Güncellenemedi.'); }
    };

    const input = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';

    return (
        <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-baloo text-2xl font-bold text-slate-950">Sürücüler</h1>
                    {yonetebilir && <Link to="/sirket" className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-white">+ Davet koduyla sürücü ekle</Link>}
                </div>
                <p className="mb-5 text-sm text-slate-500">
                    Sürücüler davet koduyla şirkete katılır. Ehliyet <strong>numarası</strong> tutulmaz; yalnızca sınıf ve geçerlilik tarihi. Ehliyet fotokopisi Belge Merkezi'ne yüklenir.
                </p>
                {hata && <p className="mb-3 text-sm text-red-600">{hata}</p>}
                {bilgi && <p className="mb-3 text-sm text-emerald-700">{bilgi}</p>}
                {!liste && !hata && <p className="text-sm text-slate-500">Yükleniyor…</p>}
                {liste && liste.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Henüz sürücü yok.</p>}

                <ul className="space-y-3">
                    {(liste ?? []).map((s) => {
                        const [etiket, renk] = EHLIYET[s.ehliyet_durumu];
                        const acik = duzen?.uye_id === s.uye_id;
                        return (
                            <li key={s.uye_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <p className="font-semibold text-slate-900">{s.ad} {s.soyad} {!s.aktif && <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-normal text-slate-700">Pasif</span>}</p>
                                        <p className="text-xs text-slate-500">{s.telefon} · {s.email}</p>
                                        <p className="mt-1 text-xs text-slate-600">
                                            Ehliyet sınıfı: <strong>{s.ehliyet_sinifi || '—'}</strong>
                                            {s.ehliyet_gecerlilik && <> · Geçerlilik: {new Date(s.ehliyet_gecerlilik).toLocaleDateString('tr-TR')}</>}
                                        </p>
                                        {s.aktif_isler.length > 0 && (
                                            <p className="mt-1 text-[11px] text-slate-500">Şu an: {s.aktif_isler.map((i) => <Link key={i.id} to={`/ilanlar/${i.id}`} className="mr-2 underline">{i.baslik}</Link>)}</p>
                                        )}
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${renk}`}>{etiket}</span>
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.musait ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{s.musait ? 'Müsait' : 'Müsait değil'}</span>
                                    </div>
                                </div>
                                {yonetebilir && !acik && (
                                    <div className="mt-3 flex gap-3 text-xs font-medium">
                                        <button className="underline" onClick={() => setDuzen({ uye_id: s.uye_id, ehliyet_sinifi: s.ehliyet_sinifi || '', ehliyet_gecerlilik: s.ehliyet_gecerlilik || '' })}>Ehliyet bilgisini düzenle</button>
                                        <button className="underline" onClick={() => kaydet({ musait: !s.musait }, s.uye_id)}>{s.musait ? 'Müsait değil yap' : 'Müsait yap'}</button>
                                    </div>
                                )}
                                {acik && (
                                    <div className="mt-3 flex flex-wrap items-end gap-3">
                                        <label className="text-xs text-slate-600">Sınıf
                                            <select className={`${input} block`} value={duzen.ehliyet_sinifi} onChange={(e) => setDuzen({ ...duzen, ehliyet_sinifi: e.target.value })}>
                                                <option value="">—</option>
                                                {SINIFLAR.map((c) => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </label>
                                        <label className="text-xs text-slate-600">Geçerlilik tarihi
                                            <input type="date" className={`${input} block`} value={duzen.ehliyet_gecerlilik} onChange={(e) => setDuzen({ ...duzen, ehliyet_gecerlilik: e.target.value })} />
                                        </label>
                                        <button onClick={() => kaydet({ ehliyet_sinifi: duzen.ehliyet_sinifi || null, ehliyet_gecerlilik: duzen.ehliyet_gecerlilik || null }, s.uye_id)}
                                            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">Kaydet</button>
                                        <button onClick={() => setDuzen(null)} className="text-xs underline">Vazgeç</button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </main>
        </div>
    );
}
