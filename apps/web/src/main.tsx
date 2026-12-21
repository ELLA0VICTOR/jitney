import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./styles.css";
import { About } from "./about";
import { CreateTrip } from "./create";
import { Home } from "./home";
import { Receipts } from "./receipts";
import { TripRoute } from "./trip";
import { Footer, Header } from "./ui";
import { WalletProvider } from "./wallets";

const root = document.getElementById("root");
if (!root) throw new Error("App root is missing.");

createRoot(root).render(<BrowserRouter>
  <WalletProvider>
    <Header />
    <main className="shell">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/new" element={<CreateTrip />} />
        <Route path="/t/:id" element={<TripRoute />} />
        <Route path="/t/:id/receipts" element={<Receipts />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<section className="page"><h1>Page not found</h1><Link className="text-link" to="/">Back to Jitney</Link></section>} />
      </Routes>
    </main>
    <Footer />
  </WalletProvider>
</BrowserRouter>);
