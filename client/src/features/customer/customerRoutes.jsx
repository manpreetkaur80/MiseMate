import { Route } from 'react-router-dom';
import CustomerLayout from './components/CustomerLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import MenuPage from './pages/MenuPage.jsx';
import CategoryPage from './pages/CategoryPage.jsx';
import FoodDetailsPage from './pages/FoodDetailsPage.jsx';
import OffersPage from './pages/OffersPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import OrderConfirmationPage from './pages/OrderConfirmationPage.jsx';
import TrackOrderPage from './pages/TrackOrderPage.jsx';
import ReservePage from './pages/ReservePage.jsx';
import ReservationPage from './pages/ReservationPage.jsx';
import MyOrdersPage from './pages/MyOrdersPage.jsx';

export const customerRoutes = (
  <Route element={<CustomerLayout />}>
    <Route path="/" element={<HomePage />} />
    <Route path="/menu" element={<MenuPage />} />
    <Route path="/menu/:categorySlug" element={<CategoryPage />} />
    <Route path="/menu/item/:itemId" element={<FoodDetailsPage />} />
    <Route path="/offers" element={<OffersPage />} />
    <Route path="/about" element={<AboutPage />} />
    <Route path="/contact" element={<ContactPage />} />
    <Route path="/reserve" element={<ReservePage />} />
    <Route path="/reservation/:token" element={<ReservationPage />} />
    <Route path="/my-orders" element={<MyOrdersPage />} />
    <Route path="/cart" element={<CartPage />} />
    <Route path="/checkout" element={<CheckoutPage />} />
    <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
    <Route path="/track-order/:id" element={<TrackOrderPage />} />
  </Route>
);
