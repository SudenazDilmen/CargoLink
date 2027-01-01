import { useState, useEffect } from 'react';
import { istekGonderAPI } from '../api/istekler.api';
import { teklifBelgeTurleriAPI } from '../api/teklifBelgeleri.api';
import { ILLER } from '../utils/iller';

const YUK_TURLERI = ['Tekstil', 'Elektronik', 'Gıda', 'Makine', 'İnşaat', 'Kimya', 'Mobilya', 'Diğer'];
const BELGE_ACIKLAMA = {
    cmr: 'Uluslararası taşımalarda taşıma senedi',
    nakliyat_sigortasi: 'Yükün hasar ve kayıp teminatı',
    adr_belgesi: 'Tehlikeli madde taşımacılığı için',
    tasima_sozlesmesi: 'Taşıyıcının imzaladığı sözleşme',
};
const girdi = 'w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-700';
const bugun = () => new Date().toISOString().slice(0, 10);

// Seçilen taşıyıcıya gönderilecek iş isteği. Filtrede girilen il/tarih/tonaj değerleri hazır gelir.
export default function IstekFormu({ tasiyici, varsayilan = {}, kapat, gonderildi }) {
    const [f, setF] = useState({
        baslik: '', aciklama: '', cikis_sehri: varsayilan.cikis || '', varis_sehri: varsayilan.varis || '', yuk_turu: '',
        tonaj: varsayilan.tonaj || '', beklenen_fiyat: '', yukleme_tarihi: varsayilan.tarih || '', teslim_tarihi: '', esya_ozelligi: '', acil_mi: false,
    });
    const [belgeTurleri, setBelgeTurleri] = useState([]);
    const [istenen, setIstenen] = useState([]);
    const [hata, setHata] = useState('');
    const [mesgul, setMesgul] = useState(false);

    useEffect(() => { teklifBelgeTurleriAPI().then((r) => setBelgeTurleri(r.data.veri || [])).catch(() => {}); }, []);
    const degistir = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
    const belgeSec = (tur) => setIstenen((s) => (s.includes(tur) ? s.filter((x) => x !== tur) : [...s, tur]));

    const gonder = async (e) => {
        e.preventDefault();
        setHata('');
        if (f.cikis_sehri === f.varis_sehri) { setHata('Çıkış ve varış şehri farklı olmalı.'); return; }
        setMesgul(true);
        try {
            const r = await istekGonderAPI({
                sirket_id: tasiyici.sirket_id, baslik: f.baslik, aciklama: f.aciklama, cikis_sehri: f.cikis_sehri, varis_sehri: f.varis_sehri, yuk_turu: f.yuk_turu,
                tonaj: Number(f.tonaj), beklenen_fiyat: Number(f.beklenen_fiyat), yukleme_tarihi: f.yukleme_tarihi, teslim_tarihi: f.teslim_tarihi,
                acil_mi: f.acil_mi, esya_ozelligi: f.esya_ozelligi || undefined, istenen_belgeler: istenen,
            });
            gonderildi(r.data.veri);
        } catch (err) {
            setHata(err.response?.data?.mesaj || 'İstek gönderilemedi.');
        } finally {
            setMesgul(false);
        }
    };

    const etiket = 'mb-1 block text-xs font-medium text-slate-600';
    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="İş isteği gönder">
            <form onSubmit={gonder} className="my-6 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
                <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                        <h2 className="font-baloo text-xl font-bold text-slate-950">İş isteği gönder</h2>
                        <p className="text-sm text-slate-500">Alıcı: <strong>{tasiyici.ad}</strong>. İş bilgileri taşıyıcıya isteğinizle birlikte iletilir; kabul etmeden önce sizinle yazışabilir.</p>
                    </div>
                    <button type="button" onClick={kapat} aria-label="Kapat" className="text-xl text-slate-500 hover:text-slate-900">×</button>
                </div>

                {hata && <p className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{hata}</p>}

                <div className="space-y-3">
                    <label className={etiket}>İş başlığı *
                        <input required minLength={3} maxLength={200} placeholder="İstanbul - Ankara tekstil yükü" className={girdi} value={f.baslik} onChange={degistir('baslik')} />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        <label className={etiket}>Çıkış şehri *
                            <select required className={girdi} value={f.cikis_sehri} onChange={degistir('cikis_sehri')}>
                                <option value="">İl seçin</option>{ILLER.map((il) => <option key={il} value={il}>{il}</option>)}
                            </select>
                        </label>
                        <label className={etiket}>Varış şehri *
                            <select required className={girdi} value={f.varis_sehri} onChange={degistir('varis_sehri')}>
                                <option value="">İl seçin</option>{ILLER.filter((il) => il !== f.cikis_sehri).map((il) => <option key={il} value={il}>{il}</option>)}
                            </select>
                        </label>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <label className={etiket}>Yük türü *
                            <select required className={girdi} value={f.yuk_turu} onChange={degistir('yuk_turu')}>
                                <option value="">Seçin…</option>{YUK_TURLERI.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </label>
                        <label className={etiket}>Tonaj (ton) *
                            <input required type="number" step="0.1" min="0.1" max="100" className={girdi} value={f.tonaj} onChange={degistir('tonaj')} />
                        </label>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <label className={etiket}>Yükleme (gidiş) tarihi *
                            <input required type="date" min={bugun()} className={girdi} value={f.yukleme_tarihi} onChange={degistir('yukleme_tarihi')} />
                        </label>
                        <label className={etiket}>Teslim tarihi *
                            <input required type="date" min={f.yukleme_tarihi || bugun()} className={girdi} value={f.teslim_tarihi} onChange={degistir('teslim_tarihi')} />
                        </label>
                    </div>
                    <label className={etiket}>Teklif ettiğiniz ücret (₺) *
                        <input required type="number" step="0.01" min="1" placeholder="15000" className={girdi} value={f.beklenen_fiyat} onChange={degistir('beklenen_fiyat')} />
                    </label>
                    <label className={etiket}>Eşya özelliği <span className="font-normal text-slate-400">(isteğe bağlı)</span>
                        <input maxLength={500} placeholder="Kırılabilir, soğuk zincir vb." className={girdi} value={f.esya_ozelligi} onChange={degistir('esya_ozelligi')} />
                    </label>
                    <label className={etiket}>Açıklama <span className="font-normal text-slate-400">(isteğe bağlı)</span>
                        <textarea rows={3} maxLength={5000} placeholder="Yük hakkında ek bilgi…" className={`${girdi} resize-none`} value={f.aciklama} onChange={degistir('aciklama')} />
                    </label>

                    {belgeTurleri.length > 0 && (
                        <div>
                            <p className="text-xs font-medium text-slate-600">Taşıyıcıdan istenen belgeler <span className="font-normal text-slate-400">(isteğe bağlı)</span></p>
                            <p className="mb-2 text-[11px] text-slate-500">Seçtiğiniz belgeleri taşıyıcı isteği kabul etmeden önce yükler; yüklemeden kabul edemez.</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {belgeTurleri.map((b) => {
                                    const secili = istenen.includes(b.tur);
                                    return (
                                        <button key={b.tur} type="button" aria-pressed={secili} onClick={() => belgeSec(b.tur)}
                                            className={`flex items-start gap-2 rounded-xl border-2 p-3 text-left transition-colors ${secili ? 'border-slate-900 bg-slate-100' : 'border-slate-200 hover:border-slate-400'}`}>
                                            <span className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border text-[10px] ${secili ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>{secili ? '✓' : ''}</span>
                                            <span><span className="block text-sm font-medium text-slate-800">{b.etiket}</span><span className="block text-[11px] text-slate-500">{BELGE_ACIKLAMA[b.tur]}</span></span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input type="checkbox" className="h-4 w-4 accent-slate-950" checked={f.acil_mi} onChange={degistir('acil_mi')} /> Acil iş
                    </label>
                </div>

                <div className="mt-5 flex gap-3">
                    <button type="button" onClick={kapat} className="flex-1 rounded-xl border-2 border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:border-slate-700">Vazgeç</button>
                    <button disabled={mesgul} className="flex-1 rounded-xl bg-slate-950 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60">{mesgul ? 'Gönderiliyor…' : 'İsteği gönder'}</button>
                </div>
            </form>
        </div>
    );
}
