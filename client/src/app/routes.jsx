import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import LoginPage from '../auth/LoginPage.jsx';
import Logout from '../auth/Logout.jsx';
import { adminRoutes } from '../features/admin/adminRoutes.jsx';
import { customerRoutes } from '../features/customer/customerRoutes.jsx';
import { waiterRoutes } from '../features/waiter/waiterRoutes.jsx';
import { kitchenRoutes } from '../features/kitchen/kitchenRoutes.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/logout" element={<Logout />} />

      <Route element={<ProtectedRoute roles={['ADMIN']} />}>
        {adminRoutes}
      </Route>

      <Route element={<ProtectedRoute roles={['WAITER', 'ADMIN']} />}>
        {waiterRoutes}
      </Route>

      <Route element={<ProtectedRoute roles={['KITCHEN', 'ADMIN']} />}>
        {kitchenRoutes}
      </Route>

      {customerRoutes}

      <Route path="*" element={<p className="state">Page not built yet.</p>} />
    </Routes>
  );
}
