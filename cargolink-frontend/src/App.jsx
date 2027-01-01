import { BrowserRouter, Routes, Route, Navigate,Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import GirisPage from './pages/GirisPage';
import KayitPage from './pages/KayitPage';
import TasiyicilarPage from './pages/TasiyicilarPage';
import IlanDetayPage from './pages/IlanDetayPage';
import IstekDetayPage from './pages/IstekDetayPage';
import TasiyiciIncelePage from './pages/TasiyiciIncelePage';
import IsverenDashboard from './pages/IsverenDashboard';
import PanelimPage from './pages/PanelimPage';
import ProfilPage from './pages/ProfilPage';
import AnaSayfa from './pages/AnaSayfa';
import AdminBelgelerPage from './pages/AdminBelgelerPage';
import BelgelerimPage from './pages/BelgelerimPage';
import BelgeKayitlariPage from './pages/BelgeKayitlariPage';
import AraclarPage from './pages/AraclarPage';
import FiloPage from './pages/FiloPage';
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
            <Route path="/tasiyicilar" element={<ProtectedRoute izinliRoller={['isveren']}>
              <TasiyicilarPage />
            </ProtectedRoute>} />
            <Route path="/tasiyicilar/:sirketId" element={<ProtectedRoute izinliRoller={['isveren']}>
              <TasiyiciIncelePage />
            </ProtectedRoute>} />
            <Route path="/istekler/:ilanId" element={<ProtectedRoute izinliRoller={['isveren', 'tasiyici']}>
              <IstekDetayPage />
            </ProtectedRoute>} />
            <Route path="/ilanlar/:id" element={<IlanDetayPage />}/>
          </Route>
          <Route path="/isveren" element={
            <ProtectedRoute izinliRoller={['isveren']}>
              <IsverenDashboard />
            </ProtectedRoute>
          } />
          <Route path="/panel" element={
            <ProtectedRoute izinliRoller={['tasiyici']}>
              <PanelimPage />
            </ProtectedRoute>
          } />
          <Route path="/tasiyici" element={<Navigate to="/panel" replace />} />
          <Route path="/kurumsal" element={<Navigate to="/panel" replace />} />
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}