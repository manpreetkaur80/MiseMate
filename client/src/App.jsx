import { AuthProvider } from './auth/AuthContext.jsx';
import AppRoutes from './app/routes.jsx';

export default function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>;
}
