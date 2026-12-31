import { Navigate, Route, Routes } from "react-router-dom";
import { ClientGate } from "./components/ClientGate";
import { RouteFade } from "./motion";
import { Analytics } from "./pages/admin/Analytics";
import { ClientDetail, ClientsList } from "./pages/admin/Clients";
import { Calendar } from "./pages/admin/Calendar";
import { Facebook } from "./pages/admin/Facebook";
import { Groomers } from "./pages/admin/Groomers";
import { Prices } from "./pages/admin/Prices";
import { SeriesDetail, SeriesList, SeriesNew } from "./pages/admin/Series";
import { Settings } from "./pages/admin/Settings";
import { Account } from "./pages/client/Account";
import { AddDog } from "./pages/client/AddDog";
import { MyBookings } from "./pages/client/MyBookings";
import { Book } from "./pages/client/Book";
import { Confirmed } from "./pages/client/Confirmed";
import { Home } from "./pages/client/Home";
import { Intake } from "./pages/client/Intake";
import { MyDogs } from "./pages/client/MyDogs";
import { Profile } from "./pages/client/Profile";
import { Status } from "./pages/client/Status";
import { Welcome } from "./pages/client/Welcome";
import { RunSheet } from "./pages/staff/RunSheet";

export function App() {
  return (
    <RouteFade>
    <Routes>
      <Route path="/" element={<ClientGate><Welcome /></ClientGate>} />
      <Route path="/home" element={<ClientGate><Home /></ClientGate>} />
      <Route path="/book" element={<ClientGate><Book /></ClientGate>} />
      <Route path="/book/dog" element={<ClientGate><Intake /></ClientGate>} />
      <Route path="/confirmed/:id" element={<ClientGate><Confirmed /></ClientGate>} />
      <Route path="/status/:id" element={<Status />} />
      <Route path="/dogs" element={<ClientGate><MyDogs /></ClientGate>} />
      <Route path="/dogs/new" element={<ClientGate><AddDog /></ClientGate>} />
      <Route path="/dogs/:id" element={<ClientGate><Profile /></ClientGate>} />
      <Route path="/bookings" element={<ClientGate><MyBookings /></ClientGate>} />
      <Route path="/account" element={<Account />} />
      <Route path="/staff" element={<RunSheet />} />
      <Route path="/admin" element={<Navigate to="/admin/calendar" replace />} />
      <Route path="/admin/calendar" element={<Calendar />} />
      <Route path="/admin/clients" element={<ClientsList />} />
      <Route path="/admin/clients/:id" element={<ClientDetail />} />
      <Route path="/admin/groomers" element={<Groomers />} />
      <Route path="/admin/series" element={<SeriesList />} />
      <Route path="/admin/series/new" element={<SeriesNew />} />
      <Route path="/admin/series/:id" element={<SeriesDetail />} />
      <Route path="/admin/prices" element={<Prices />} />
      <Route path="/admin/analytics" element={<Analytics />} />
      <Route path="/admin/facebook" element={<Facebook />} />
      <Route path="/admin/settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
    </RouteFade>
  );
}
