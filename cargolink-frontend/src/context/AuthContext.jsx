import { createContext, useContext, useState, useEffect } from 'react';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [kullanici, setKullanici] = useState(null);
    const [yukleniyor, setYukleniyor] = useState(true);

    useEffect(() => {
        // Sayfa yenilenince localStorage'dan kullanıcıyı geri yükle
        const kayitliKullanici = localStorage.getItem('kullanici');
        const token = localStorage.getItem('token');
        if (kayitliKullanici && token) {
            setKullanici(JSON.parse(kayitliKullanici));
        }
        setYukleniyor(false);
    }, []);

    const girisYap = (token, kullaniciVerisi) => {
        localStorage.setItem('token', token);
        localStorage.setItem('kullanici', JSON.stringify(kullaniciVerisi));
        setKullanici(kullaniciVerisi);
    };

    const cikisYap = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('kullanici');
        setKullanici(null);
    };

    // ad + soyad birleştirme — backend ayrı gönderiyor
    const kullaniciTamAd = kullanici
        ? `${kullanici.ad || ''} ${kullanici.soyad || ''}`.trim()
        : '';

    return (
        <AuthContext.Provider value={{
            kullanici,
            kullaniciTamAd,
            yukleniyor,
            girisYap,
            cikisYap
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth AuthProvider içinde kullanılmalı');
    return context;
};