import { BrowserRouter, Routes, Route, Navigate,Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import GirisPage from './pages/GirisPage';
import KayitPage from './pages/KayitPage';
import IlanlarPage from './pages/IlanlarPage';
import IlanDetayPage from './pages/IlanDetayPage';
import IlanOlusturPage from './pages/IlanOlusturPage';
import IsverenDashboard from './pages/IsverenDashboard';
import TasiyiciDashboard from './pages/TasiyiciDashboard';
import ProfilPage from './pages/ProfilPage';
import AnaSayfa from './pages/AnaSayfa';
import AdminBelgelerPage from './pages/AdminBelgelerPage';
import BelgelerimPage from './pages/BelgelerimPage';
import BelgeKayitlariPage from './pages/BelgeKayitlariPage';
import AraclarPage from './pages/AraclarPage';
import GorevlerimPage from './pages/GorevlerimPage';
import FiloPage from './pages/FiloPage';
import KurumsalPanelPage from './pages/KurumsalPanelPage';
import SuruculerPage from './pages/SuruculerPage';
import TasimalarPage from './pages/TasimalarPage';
import SirketPage from './pages/SirketPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AnaSayfa />} />
          <Route path="/giris" element={<GirisPage />} />
          <Route path="/kayit" element={<KayitPage />} />
          <Route element={<ProtectedRoute><Outlet/></ProtectedRoute>}>
            <Route path="/ilanlar" element={<IlanlarPage />}/>
            <Route path="/ilanlar/:id" element={<IlanDetayPage />}/>
            <Route path="/ilanlar/olustur" element={<ProtectedRoute izinliRoller={['isveren']}>
              <IlanOlusturPage />
            </ProtectedRoute>
            }/>
          </Route>
          <Route path="/isveren" element={
            <ProtectedRoute izinliRoller={['isveren']}>
              <IsverenDashboard />
            </ProtectedRoute>
          } />
          <Route path="/tasiyici" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <TasiyiciDashboard />
            </ProtectedRoute>
          } />
          <Route path="/kurumsal" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <KurumsalPanelPage />
            </ProtectedRoute>
          } />
          <Route path="/suruculer" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <SuruculerPage />
            </ProtectedRoute>
          } />
          <Route path="/tasimalar" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <TasimalarPage />
            </ProtectedRoute>
          } />
          <Route path="/sirket" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <SirketPage />
            </ProtectedRoute>
          } />
          <Route path="/araclar" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <AraclarPage />
            </ProtectedRoute>
          } />
          <Route path="/gorevlerim" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <GorevlerimPage />
            </ProtectedRoute>
          } />
          <Route path="/filo" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <FiloPage />
            </ProtectedRoute>
          } />
          <Route path="/belgelerim" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <BelgelerimPage />
            </ProtectedRoute>
          } />
          <Route path="/belge-kayitlari" element={
            <ProtectedRoute izinliRoller={['tasiyici', 'isveren', 'admin']}>
              <BelgeKayitlariPage />
            </ProtectedRoute>
          } />
          <Route path="/admin/belgeler" element={
            <ProtectedRoute izinliRoller={['admin']}>
              <AdminBelgelerPage />
            </ProtectedRoute>
          } />
          <Route path="/profil" element={
            <ProtectedRoute>
              <ProfilPage />
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/ilanlar" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}