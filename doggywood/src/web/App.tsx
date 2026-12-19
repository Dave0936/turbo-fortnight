import { Navigate, Route, Routes } from "react-router-dom";
import { Analytics } from "./pages/admin/Analytics";
import { Calendar } from "./pages/admin/Calendar";
import { Facebook } from "./pages/admin/Facebook";
import { Groomers } from "./pages/admin/Groomers";
import { SeriesDetail, SeriesList, SeriesNew } from "./pages/admin/Series";
import { Settings } from "./pages/admin/Settings";
import { Account } from "./pages/client/Account";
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
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/home" element={<Home />} />
      <Route path="/book" element={<Book />} />
      <Route path="/book/dog" element={<Intake />} />
      <Route path="/confirmed/:id" element={<Confirmed />} />
      <Route path="/status/:id" element={<Status />} />
      <Route path="/dogs" element={<MyDogs />} />
      <Route path="/dogs/:id" element={<Profile />} />
      <Route path="/account" element={<Account />} />
      <Route path="/staff" element={<RunSheet />} />
      <Route path="/admin" element={<Navigate to="/admin/calendar" replace />} />
      <Route path="/admin/calendar" element={<Calendar />} />
      <Route path="/admin/groomers" element={<Groomers />} />
      <Route path="/admin/series" element={<SeriesList />} />
      <Route path="/admin/series/new" element={<SeriesNew />} />
      <Route path="/admin/series/:id" element={<SeriesDetail />} />
      <Route path="/admin/analytics" element={<Analytics />} />
      <Route path="/admin/facebook" element={<Facebook />} />
      <Route path="/admin/settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  );
}
