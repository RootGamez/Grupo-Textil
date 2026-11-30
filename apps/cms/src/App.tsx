import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PosLayout, RoleLayout, ShellLayout } from './components/layout/RouteLayouts';
import { ToastContainer } from './components/ui/ToastContainer';
import { PageFallback } from './components/layout/PageFallback';
import { useSessionStore } from './store/sessionStore';
import { ADMIN_ONLY, ALL_ROLES, OWNER_ONLY } from './lib/roles';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';

/*
 * Rutas del CMS. Las páginas de operación (POS, pedidos, caja, gastos, reportes…)
 * viven en archivos de otro módulo con export por defecto; aquí solo se montan.
 * Cada página se carga bajo demanda (el POS no arrastra el catálogo) y, ya con
 * sesión, se precargan todas en segundo plano.
 */
const pageLoaders = {
  ForgotPasswordPage: () => import('./pages/ForgotPasswordPage'),
  ResetPasswordPage: () => import('./pages/ResetPasswordPage'),
  ProfilePage: () => import('./pages/ProfilePage'),
  UsersPage: () => import('./pages/UsersPage'),
  LocationsPage: () => import('./pages/LocationsPage'),
  CategoriesPage: () => import('./pages/CategoriesPage'),
  ProductsPage: () => import('./pages/ProductsPage'),
  ProductFormPage: () => import('./pages/ProductFormPage'),
  ServicesPage: () => import('./pages/ServicesPage'),
  ServiceFormPage: () => import('./pages/ServiceFormPage'),
  FabricsPage: () => import('./pages/FabricsPage'),
  BusinessSettingsPage: () => import('./pages/BusinessSettingsPage'),
  WhatsappConfigPage: () => import('./pages/WhatsappConfigPage'),
  QuotesPage: () => import('./pages/QuotesPage'),
  CustomersPage: () => import('./pages/CustomersPage'),
  CustomerDetailPage: () => import('./pages/CustomerDetailPage'),
  InventoryPage: () => import('./pages/InventoryPage'),
  InventoryProductPage: () => import('./pages/InventoryProductPage'),
  PosPage: () => import('./pages/PosPage'),
  SalesHistoryPage: () => import('./pages/SalesHistoryPage'),
  CashClosuresPage: () => import('./pages/CashClosuresPage'),
  PedidosPage: () => import('./pages/PedidosPage'),
  OrderDetailPage: () => import('./pages/OrderDetailPage'),
  ExpensesPage: () => import('./pages/ExpensesPage'),
  ExpenseCategoriesPage: () => import('./pages/ExpenseCategoriesPage'),
  ReportsPage: () => import('./pages/ReportsPage'),
  DashboardPage: () => import('./pages/DashboardPage'),
  TodayIncomePage: () => import('./pages/TodayIncomePage'),
};

const ForgotPasswordPage = lazy(pageLoaders.ForgotPasswordPage);
const ResetPasswordPage = lazy(pageLoaders.ResetPasswordPage);
const ProfilePage = lazy(pageLoaders.ProfilePage);
const UsersPage = lazy(pageLoaders.UsersPage);
const LocationsPage = lazy(pageLoaders.LocationsPage);
const CategoriesPage = lazy(pageLoaders.CategoriesPage);
const ProductsPage = lazy(pageLoaders.ProductsPage);
const ProductFormPage = lazy(pageLoaders.ProductFormPage);
const ServicesPage = lazy(pageLoaders.ServicesPage);
const ServiceFormPage = lazy(pageLoaders.ServiceFormPage);
const FabricsPage = lazy(pageLoaders.FabricsPage);
const BusinessSettingsPage = lazy(pageLoaders.BusinessSettingsPage);
const WhatsappConfigPage = lazy(pageLoaders.WhatsappConfigPage);
const QuotesPage = lazy(pageLoaders.QuotesPage);
const CustomersPage = lazy(pageLoaders.CustomersPage);
const CustomerDetailPage = lazy(pageLoaders.CustomerDetailPage);
const InventoryPage = lazy(pageLoaders.InventoryPage);
const InventoryProductPage = lazy(pageLoaders.InventoryProductPage);
const PosPage = lazy(pageLoaders.PosPage);
const SalesHistoryPage = lazy(pageLoaders.SalesHistoryPage);
const CashClosuresPage = lazy(pageLoaders.CashClosuresPage);
const PedidosPage = lazy(pageLoaders.PedidosPage);
const OrderDetailPage = lazy(pageLoaders.OrderDetailPage);
const ExpensesPage = lazy(pageLoaders.ExpensesPage);
const ExpenseCategoriesPage = lazy(pageLoaders.ExpenseCategoriesPage);
const ReportsPage = lazy(pageLoaders.ReportsPage);
const DashboardPage = lazy(pageLoaders.DashboardPage);
const TodayIncomePage = lazy(pageLoaders.TodayIncomePage);

/** Tras iniciar sesión, descarga en segundo plano el código de todas las páginas
 * para que el primer cambio de vista no espere la red. */
function usePrefetchPages(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const run = () => Object.values(pageLoaders).forEach((load) => void load().catch(() => undefined));
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 1500);
    return () => window.clearTimeout(id);
  }, [enabled]);
}

export default function App() {
  const isLoggedIn = useSessionStore((state) => Boolean(state.token));
  usePrefetchPages(isLoggedIn);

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
              <Route path="/inventario/:productId" element={<InventoryProductPage />} />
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
