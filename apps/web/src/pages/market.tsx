import { useLocation } from "react-router-dom";
import { BackLink, WithMarket } from "../market/load.tsx";
import { MarketView } from "../market/view.tsx";

export default function MarketPage() {
  // The list can send a visitor here with an answer already selected.
  const { state } = useLocation() as { state: { answer?: number } | null };
  return <><BackLink /><WithMarket>{(market, put) => <MarketView key={market.id} market={market} put={put} first={state?.answer} />}</WithMarket></>;
}
