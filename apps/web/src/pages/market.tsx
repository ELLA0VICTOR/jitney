import { BackLink, WithMarket } from "../market/load.tsx";
import { MarketView } from "../market/view.tsx";

export default function MarketPage() {
  return <><BackLink /><WithMarket>{(market, put) => <MarketView key={market.id} market={market} put={put} />}</WithMarket></>;
}
