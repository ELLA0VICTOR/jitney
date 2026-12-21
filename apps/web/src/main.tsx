import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import "@fontsource-variable/funnel-display/wght.css";
import "@fontsource-variable/funnel-sans/wght.css";
import "@fontsource-variable/geist-mono/wght.css";
import "./tokens.css";
import { Landing } from "./landing";
import { About } from "./about";
import { CreateTrip } from "./create";
import { Home } from "./home";
import { Receipts } from "./receipts";
import { TripRoute } from "./trip";
import { AppShell } from "./app-shell";
import { WalletProvider } from "./wallets";

const root = document.getElementById("root");
if (!root) throw new Error("App root is missing.");

createRoot(root).render(<BrowserRouter>
  <WalletProvider>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<AppShell />}>
        <Route path="/app" element={<Home />} />
        <Route path="/new" element={<CreateTrip />} />
        <Route path="/t/:id" element={<TripRoute />} />
        <Route path="/t/:id/receipts" element={<Receipts />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<section className="view on"><h1 className="h1">Page not found</h1><Link to="/app">Back to trips</Link></section>} />
      </Route>
    </Routes>
  </WalletProvider>
</BrowserRouter>);
