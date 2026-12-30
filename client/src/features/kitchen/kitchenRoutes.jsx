import { Route } from 'react-router-dom';
import KitchenLayout from './components/KitchenLayout.jsx';
import KitchenDashboard from './pages/KitchenDashboard.jsx';
import KitchenOrdersPage from './pages/KitchenOrdersPage.jsx';
import StaffWasteReport from '../waste-plus/StaffWasteReport.jsx';

export const kitchenRoutes = (
  <Route path="/kitchen" element={<KitchenLayout />}>
    <Route index element={<KitchenDashboard />} />
    <Route path="orders" element={<KitchenOrdersPage />} />
    <Route path="report" element={<StaffWasteReport />} />
  </Route>
);
