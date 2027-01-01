import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import GirisPage from './pages/GirisPage';
import KayitPage from './pages/KayitPage';
import Panel from './pages/Panel';
import ProfilPage from './pages/ProfilPage';
import { rolIcerikleri } from './pages/rolIcerikleri';
import { lazy, Suspense } from 'react';

const TestTasiyici = import.meta.env.DEV && import.meta.env.MODE==='development' && import.meta.hot &&
    typeof window!=='undefined' && /^http:\/\/localhost:517[34]$/.test(window.location.origin)
    ? lazy(()=>import('../dev/TestTasiyici.jsx')) : null;
import AnaSayfa from './pages/AnaSayfa';

export default function App() {
  if (TestTasiyici && window.location.pathname==='/yerel-test/tasiyici') {
    return <Suspense fallback={<p>TEST oturumu açılıyor…</p>}><TestTasiyici/></Suspense>;
  }
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AnaSayfa />} />
          {Object.entries(rolIcerikleri).map(([rol, sayfa]) => (
            <Route key={rol} path={sayfa.yol} element={<AnaSayfa key={rol} rol={rol} />} />
          ))}
          <Route path="/giris" element={<GirisPage />} />
          <Route path="/kayit" element={<KayitPage />} />
          <Route path="/isveren" element={
            <ProtectedRoute izinliRoller={['isveren']}>
              <Panel />
            </ProtectedRoute>
          } />
          <Route path="/tasiyici" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <Panel />
            </ProtectedRoute>
          } />
          <Route path="/profil" element={
            <ProtectedRoute>
              <ProfilPage />
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
