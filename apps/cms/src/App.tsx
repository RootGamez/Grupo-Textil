import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PosLayout, RoleLayout, ShellLayout } from './components/layout/RouteLayouts';
import { ToastContainer } from './components/ui/ToastContainer';
import { Skeleton } from './components/ui/Skeleton';
import { ADMIN_ONLY, ALL_ROLES, OWNER_ONLY } from './lib/roles';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';

/*
 * Rutas del CMS. Las páginas de operación (POS, pedidos, caja, gastos, reportes…)
 * viven en archivos de otro módulo con export por defecto; aquí solo se montan.
 * Cada página se carga bajo demanda para que el POS no arrastre el catálogo.
 */
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const LocationsPage = lazy(() => import('./pages/LocationsPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const ProductFormPage = lazy(() => import('./pages/ProductFormPage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const ServiceFormPage = lazy(() => import('./pages/ServiceFormPage'));
const FabricsPage = lazy(() => import('./pages/FabricsPage'));
const BusinessSettingsPage = lazy(() => import('./pages/BusinessSettingsPage'));
const WhatsappConfigPage = lazy(() => import('./pages/WhatsappConfigPage'));
const QuotesPage = lazy(() => import('./pages/QuotesPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'));
const InventoryPage = lazy(() => import('./pages/InventoryPage'));

// Operación (otro módulo): default export.
const PosPage = lazy(() => import('./pages/PosPage'));
const SalesHistoryPage = lazy(() => import('./pages/SalesHistoryPage'));
const CashClosuresPage = lazy(() => import('./pages/CashClosuresPage'));
const PedidosPage = lazy(() => import('./pages/PedidosPage'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const ExpenseCategoriesPage = lazy(() => import('./pages/ExpenseCategoriesPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const TodayIncomePage = lazy(() => import('./pages/TodayIncomePage'));

function PageFallback() {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-3">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

export default function App() {
  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* POS a pantalla completa. */}
          <Route element={<PosLayout />}>
            <Route path="/pos" element={<PosPage />} />
          </Route>

          <Route element={<ShellLayout />}>
            {/* Todos los roles (el vendedor, solo con datos de su puesto: lo impone la API). */}
            <Route element={<RoleLayout roles={ALL_ROLES} />}>
              <Route path="/pedidos" element={<PedidosPage />} />
              <Route path="/pedidos/:id" element={<OrderDetailPage />} />
              <Route path="/caja" element={<CashClosuresPage />} />
              <Route path="/hoy" element={<TodayIncomePage />} />
              <Route path="/inventario" element={<InventoryPage />} />
              <Route path="/ajustes/perfil" element={<ProfilePage />} />
            </Route>

            {/* Owner y admin. Un vendedor que entre por URL va a su inicio (/pos). */}
            <Route element={<RoleLayout roles={ADMIN_ONLY} />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/ventas" element={<SalesHistoryPage />} />
              <Route path="/gastos" element={<ExpensesPage />} />
              <Route path="/gastos/categorias" element={<ExpenseCategoriesPage />} />
              <Route path="/reportes" element={<ReportsPage />} />

              <Route path="/catalogo/productos" element={<ProductsPage />} />
              <Route path="/catalogo/productos/:id" element={<ProductFormPage />} />
              <Route path="/catalogo/servicios" element={<ServicesPage />} />
              <Route path="/catalogo/servicios/:id" element={<ServiceFormPage />} />
              <Route path="/catalogo/categorias" element={<CategoriesPage />} />
              <Route path="/catalogo/telas" element={<FabricsPage />} />

              <Route path="/clientes" element={<CustomersPage />} />
              <Route path="/clientes/:id" element={<CustomerDetailPage />} />
              <Route path="/web/cotizaciones" element={<QuotesPage />} />
              <Route path="/web/whatsapp" element={<WhatsappConfigPage />} />
              <Route path="/ajustes/puestos" element={<LocationsPage />} />
            </Route>

            <Route element={<RoleLayout roles={OWNER_ONLY} />}>
              <Route path="/ajustes/usuarios" element={<UsersPage />} />
              <Route path="/ajustes/negocio" element={<BusinessSettingsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
      {/* Toast global, también visible en /login (fuera del AppShell). */}
      <ToastContainer />
    </>
  );
}
