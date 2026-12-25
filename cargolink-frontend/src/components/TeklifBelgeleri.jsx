import { useState } from 'react';
import { belgeDosyaAPI } from '../api/belgeler.api';

// İşveren: bir teklifle gelen işe özel belgeleri görüntüler (dosya yetkili isteğiyle çekilir, bağlantı herkese açık değildir)
export default function TeklifBelgeleri({ belgeler }) {
    const [hata, setHata] = useState('');
    if (!belgeler?.length) return null;

    const ac = async (b) => {
        setHata('');
        try {
            const r = await belgeDosyaAPI(b.id);
            const url = URL.createObjectURL(r.data);
            window.open(url, '_blank', 'noopener');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {
            setHata('Belge açılamadı.');
        }
    };

    return (
        <div className="mt-1.5">
            <p className="text-[11px] font-medium text-slate-600">📎 İşe özel belgeler</p>
            <ul className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                {belgeler.map((b) => (
                    <li key={b.id}>
                        <button type="button" onClick={() => ac(b)} className="text-xs text-slate-800 underline hover:text-slate-950">{b.etiket}</button>
                    </li>
                ))}
            </ul>
            {hata && <p className="text-[11px] text-red-600">{hata}</p>}
        </div>
    );
}
