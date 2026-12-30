import { NavLink, Link, Outlet } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext.jsx';
import '../styles/admin.css';

const LINKS = [['', 'Dashboard'], ['orders', 'Orders'], ['menu', 'Menu'], ['categories', 'Categories'], ['inventory', 'Inventory'],
  ['recipes', 'Recipes'], ['forecast', 'Demand forecast'], ['waste', 'Waste tracker'], ['waste-plus', 'Waste & purchasing'], ['reports', 'Reports'], ['reviews', 'Reviews'], ['settings', 'Settings']];

export default function AdminLayout() {
  const { user } = useAuth();
  return (
    <div className="shell">
      <aside className="side">
        <strong>MiseMate</strong>
        <nav>{LINKS.map(([to, text]) => <NavLink key={to} to={`/admin/${to}`.replace(/\/$/, '')} end>{text}</NavLink>)}</nav>
        <div className="who"><span>{user.name}</span><Link className="logout" to="/logout">Logout</Link></div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
