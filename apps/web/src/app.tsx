import { NAME } from "@market/core";
import { Component, Suspense, lazy, useEffect, type ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";

// The landing page needs none of the Stellar code, so the market side loads on its own.
const Shell = lazy(() => import("./ui/shell.tsx"));
const Landing = lazy(() => import("./landing/landing.tsx"));
const Markets = lazy(() => import("./pages/markets.tsx"));
const MarketPage = lazy(() => import("./pages/market.tsx"));
const Receipts = lazy(() => import("./pages/receipts.tsx"));
const Agree = lazy(() => import("./pages/agree.tsx"));
const Ask = lazy(() => import("./pages/ask.tsx"));
const Positions = lazy(() => import("./pages/positions.tsx"));
const Creator = lazy(() => import("./pages/creator.tsx"));
const Limits = lazy(() => import("./pages/limits.tsx"));
const Try = lazy(() => import("./pages/try.tsx"));
const Cheat = lazy(() => import("./pages/cheat.tsx"));
const Missing = lazy(() => import("./pages/missing.tsx"));

const TITLES: [RegExp, string][] = [
  [/^\/markets/, "Markets"], [/^\/ask/, "Ask a question"], [/^\/positions/, "Your positions"], [/^\/creator/, "A creator's record"],
  [/receipts$/, "Receipts"], [/agree$/, "Agree to be listed"], [/^\/m\//, "Market"], [/^\/limits/, "Rules and limits"],
  [/^\/try/, "Try it in a minute"], [/^\/cheat/, "Try to cheat"],
];

function Title() {
  const { pathname } = useLocation();
  useEffect(() => {
    const title = TITLES.find(([path]) => path.test(pathname))?.[1];
    document.title = title ? `${title} | ${NAME}` : `${NAME}: ask the crowd, keep the answer`;
  }, [pathname]);
  return null;
}

/** A broken page says so and offers a way out. After an update, an open page can miss its old files. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override render() {
    if (!this.state.broken) return this.props.children;
    return <div className="mk"><div className="none" role="alert"><p>This page didn't load. Your money and tickets are safe on Testnet.</p><button className="tx" onClick={() => location.reload()}>Load it again</button></div></div>;
  }
}

export const App = () => (
  <Guard><BrowserRouter>
    <Title />
    <Suspense fallback={null}><Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<Shell />}>
        <Route path="/markets" element={<Markets />} />
        <Route path="/m/:address" element={<MarketPage />} />
        <Route path="/m/:address/receipts" element={<Receipts />} />
        <Route path="/m/:address/agree" element={<Agree />} />
        <Route path="/ask" element={<Ask />} />
        <Route path="/positions" element={<Positions />} />
        <Route path="/creator/:address" element={<Creator />} />
        <Route path="/limits" element={<Limits />} />
        <Route path="/try" element={<Try />} />
        <Route path="/cheat" element={<Cheat />} />
        <Route path="*" element={<Missing />} />
      </Route>
    </Routes></Suspense>
  </BrowserRouter></Guard>
);
