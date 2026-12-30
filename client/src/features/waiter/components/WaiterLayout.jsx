import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext.jsx';
import ReadyToast from './ReadyToast.jsx';
import '../styles/waiter.css';

export default function WaiterLayout() {
  const { user } = useAuth();
  return (
    <div className="waiter">
      <header>
        <strong>MiseMate · Floor</strong>
        <nav>
          <NavLink to="/waiter" end>Dashboard</NavLink>
          <NavLink to="/waiter/tables">Tables</NavLink>
          <NavLink to="/waiter/orders">Orders</NavLink>
          <NavLink to="/waiter/billing">Billing</NavLink>
          <NavLink to="/waiter/waste">Waste</NavLink>
        </nav>
        <span className="who">{user.name}<Link className="logout" to="/logout">Logout</Link></span>
      </header>
      <main><Outlet /></main>
      <ReadyToast />
    </div>
  );
}
