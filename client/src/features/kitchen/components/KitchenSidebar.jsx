import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext.jsx';

export default function KitchenSidebar({ waiting }) {
  const { user } = useAuth();
  return (
    <aside className="side">
      <strong>MiseMate · Kitchen</strong>
      <nav>
        <NavLink to="/kitchen" end>Dashboard</NavLink>
        <NavLink to="/kitchen/orders">Order queue{waiting > 0 && <span className="k-pill">{waiting}</span>}</NavLink>
        <NavLink to="/kitchen/report">Report waste</NavLink>
        {user.role === 'ADMIN' && <NavLink to="/admin" end>Back to admin</NavLink>}
      </nav>
      <div className="who"><span>{user.name}</span><Link className="logout" to="/logout">Logout</Link></div>
    </aside>
  );
}
