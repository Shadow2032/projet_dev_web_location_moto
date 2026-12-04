import { Route, Routes } from 'react-router'
import MainLayout from '@/layouts/MainLayout'
import Home from '@/views/Home'
import Catalog from '@/views/Catalog'
import Login from '@/views/Login'
import Register from '@/views/Register'
import NotFound from '@/views/NotFound'

// Table des routes du site : une URL = une page (fichier dans src/views/).
// Toutes les pages sont affichées à l'intérieur du MainLayout (en-tête + navigation).
export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        {/* "*" attrape toutes les URL inconnues : page 404 */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
