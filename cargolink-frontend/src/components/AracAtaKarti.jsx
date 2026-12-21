import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ilanAtamaAPI, aracAtaAPI, surucuAtaAPI } from '../api/araclar.api';

// Kabul edilen işe şirketin hangi aracıyla gidileceğini seçtirir
export default function AracAtaKarti({ ilanId }) {
    const [veri, setVeri] = useState(null);
    const [secili, setSecili] = useState('');
    const [seciliSurucu, setSeciliSurucu] = useState('');
    const [hata, setHata] = useState('');
    const [bilgi, setBilgi] = useState('');
    const [mesgul, setMesgul] = useState(false);

    const yukle = useCallback(async () => {
        try {
            const res = await ilanAtamaAPI(ilanId);
            setVeri(res.data.veri);
            setSecili(res.data.veri.atanan?.id || '');
            setSeciliSurucu(res.data.veri.atanan_surucu?.id || '');
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Atama bilgisi alınamadı.');
        }
    }, [ilanId]);

    useEffect(() => { yukle(); }, [yukle]);

    const ata = async () => {
        setHata(''); setBilgi(''); setMesgul(true);
        try {
            await aracAtaAPI(ilanId, secili);
            setBilgi('Araç işe atandı.');
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Atama yapılamadı.');
        } finally {
            setMesgul(false);
        }
    };

    const surucuAta = async () => {
        setHata(''); setBilgi(''); setMesgul(true);
        try {
            await surucuAtaAPI(ilanId, seciliSurucu || null);
            setBilgi(seciliSurucu ? 'Sürücü atandı, bildirim gönderildi.' : 'Sürücü ataması kaldırıldı.');
            await yukle();
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'Sürücü atanamadı.');
        } finally {
            setMesgul(false);
        }
    };

    if (!veri) return hata ? <p className="mt-4 text-sm text-red-600">{hata}</p> : null;

    return (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-baloo text-lg font-bold text-slate-950">🚛 İşi yapacak araç</h3>
            {veri.atanan ? (
                <p className="mt-1 text-sm text-slate-700">Atanan araç: <strong>{veri.atanan.plaka}</strong> ({veri.atanan.arac_turu})</p>
            ) : (
                <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Bu işe henüz araç atanmadı. Canlı konum paylaşımı için bir araç seçin.
                </p>
            )}

            {veri.degistirilebilir && (
                veri.secilebilir.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">
                        Atanabilecek onaylı araç yok. <Link to="/araclar" className="underline">Araçlarım</Link> sayfasından araç ekleyip belgelerini onaylatın.
                    </p>
                ) : (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <select value={secili} onChange={(e) => setSecili(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                            <option value="">Araç seçin…</option>
                            {veri.secilebilir.map((a) => (
                                <option key={a.id} value={a.id} disabled={a.baska_isi_var}>
                                    {a.plaka} · {a.arac_turu} · {a.kapasite_ton} ton{a.baska_isi_var ? ' — başka işte, seçilemez' : ''}
                                </option>
                            ))}
                        </select>
                        <button onClick={ata} disabled={!secili || mesgul || secili === veri.atanan?.id}
                            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50">
                            {veri.atanan ? 'Aracı değiştir' : 'Aracı ata'}
                        </button>
                    </div>
                )
            )}
            {!veri.degistirilebilir && veri.atanan && <p className="mt-2 text-[11px] text-slate-400">Taşıma başladığı için araç değiştirilemez.</p>}

            {veri.suruculer.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="text-sm text-slate-700">Sürücü: <strong>{veri.atanan_surucu ? `${veri.atanan_surucu.ad} ${veri.atanan_surucu.soyad}` : 'atanmadı'}</strong></p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <select value={seciliSurucu} onChange={(e) => setSeciliSurucu(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                            <option value="">Sürücü yok</option>
                            {veri.suruculer.map((x) => <option key={x.id} value={x.id} disabled={!x.onayli}>{x.ad}{x.onayli ? '' : ' — belgeleri onaysız, atanamaz'}</option>)}
                        </select>
                        <button onClick={surucuAta} disabled={mesgul || seciliSurucu === (veri.atanan_surucu?.id || '')}
                            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50">
                            Sürücüyü kaydet
                        </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Atanan sürücü bu işi kendi hesabından görür, aşamayı ilerletir ve telefonundan konum paylaşır.</p>
                </div>
            )}
            {hata && <p className="mt-2 text-sm text-red-600">{hata}</p>}
            {bilgi && <p className="mt-2 text-sm text-emerald-700">{bilgi}</p>}
        </section>
    );
}
