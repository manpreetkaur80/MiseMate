import { Route } from 'react-router-dom';
import AdminLayout from './components/AdminLayout.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import MenuManagementPage from './pages/MenuManagementPage.jsx';
import CategoriesPage from './pages/CategoriesPage.jsx';
import InventoryPage from './pages/InventoryPage.jsx';
import RecipesPage from './pages/RecipesPage.jsx';
import DemandForecastPage from './pages/DemandForecastPage.jsx';
import WasteTrackerPage from './pages/WasteTrackerPage.jsx';
import OrdersOverviewPage from './pages/OrdersOverviewPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import ReviewsPage from './pages/ReviewsPage.jsx';
import WastePurchasingPage from '../waste-plus/WastePurchasingPage.jsx';

export const adminRoutes = (
  <Route path="/admin" element={<AdminLayout />}>
    <Route index element={<AdminDashboard />} />
    <Route path="menu" element={<MenuManagementPage />} />
    <Route path="categories" element={<CategoriesPage />} />
    <Route path="inventory" element={<InventoryPage />} />
    <Route path="recipes" element={<RecipesPage />} />
    <Route path="forecast" element={<DemandForecastPage />} />
    <Route path="waste" element={<WasteTrackerPage />} />
    <Route path="waste-plus" element={<WastePurchasingPage />} />
    <Route path="orders" element={<OrdersOverviewPage />} />
    <Route path="reports" element={<ReportsPage />} />
    <Route path="reviews" element={<ReviewsPage />} />
    <Route path="settings" element={<SettingsPage />} />
  </Route>
);
