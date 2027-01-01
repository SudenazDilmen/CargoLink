import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { anaSayfa } from '../utils/yetki';

export default function ProtectedRoute({ children, izinliRoller }) {
    const { kullanici, yukleniyor } = useAuth();

    if (yukleniyor) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="w-10 h-10 border-4 border-cargo-300 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!kullanici) return <Navigate to="/giris" replace />;

    if (izinliRoller && !izinliRoller.includes(kullanici.rol)) {
        return <Navigate to={anaSayfa(kullanici)} replace />;
    }

    return children;
}