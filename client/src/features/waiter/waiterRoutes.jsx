import { Route } from 'react-router-dom';
import WaiterLayout from './components/WaiterLayout.jsx';
import WaiterDashboard from './pages/WaiterDashboard.jsx';
import TablesPage from './pages/TablesPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import BillingPage from './pages/BillingPage.jsx';
import StaffWasteReport from '../waste-plus/StaffWasteReport.jsx';

export const waiterRoutes = (
  <Route path="/waiter" element={<WaiterLayout />}>
    <Route index element={<WaiterDashboard />} />
    <Route path="tables" element={<TablesPage />} />
    <Route path="orders" element={<OrdersPage />} />
    <Route path="billing" element={<BillingPage />} />
    <Route path="waste" element={<StaffWasteReport title="Waste" />} />
  </Route>
);
