import { Route, Routes } from 'react-router'
import MainLayout from '@/layouts/MainLayout'
import Home from '@/views/Home'
import Catalog from '@/views/Catalog'
import MotorcycleDetail from '@/views/MotorcycleDetail'
import Login from '@/views/Login'
import Register from '@/views/Register'
import NotFound from '@/views/NotFound'
import MyReservations from '@/views/MyReservations'
import ReservationDetail from '@/views/ReservationDetail'
import Profile from '@/views/Profile'
import Dashboard from '@/views/admin/Dashboard'
import AdminBrands from '@/views/admin/AdminBrands'
import AdminMotorcycles from '@/views/admin/AdminMotorcycles'
import AdminMaintenances from '@/views/admin/AdminMaintenances'
import AdminUsageLogs from '@/views/admin/AdminUsageLogs'
import AdminReservations from '@/views/admin/AdminReservations'
import AdminUsers from '@/views/admin/AdminUsers'
import ProtectedRoute from '@/components/ProtectedRoute'

// Table des routes du site : une URL = une page (fichier dans src/views/).
// Toutes les pages sont affichées à l'intérieur du MainLayout (en-tête + navigation).
export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="motorcycles/:id" element={<MotorcycleDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        {/* Membres connectés (USER ou ADMIN) */}
        <Route element={<ProtectedRoute />}>
          <Route path="reservations" element={<MyReservations />} />
          <Route path="reservations/:id" element={<ReservationDetail />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        {/* Admins uniquement : toutes les pages sous /admin */}
        <Route path="admin" element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route index element={<Dashboard />} />
          <Route path="brands" element={<AdminBrands />} />
          <Route path="motorcycles" element={<AdminMotorcycles />} />
          <Route path="motorcycles/:id/maintenances" element={<AdminMaintenances />} />
          <Route path="motorcycles/:id/usage-logs" element={<AdminUsageLogs />} />
          <Route path="reservations" element={<AdminReservations />} />
          <Route path="users" element={<AdminUsers />} />
        </Route>

        {/* "*" attrape toutes les URL inconnues : page 404 */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
