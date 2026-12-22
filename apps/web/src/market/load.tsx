import type { Market } from "@market/core";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useMarket } from "../lib/markets.ts";
import { Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icons.tsx";

export const BackLink = ({ to = "/markets", children = "Back to markets" }: { to?: string; children?: ReactNode }) =>
  <Link className="bk pad" to={to}><Icon name="back" />{children}</Link>;

/** Reads the market in the address bar and says what is going on until it is there. */
export function WithMarket({ children }: { children: (market: Market, put: (market: Market) => void) => ReactNode }) {
  const { address = "" } = useParams();
  const { value, error, refresh, put } = useMarket(address);
  if (value) return children(value, put);
  if (error) return <Trouble text={error} retry={() => void refresh()} />;
  if (value === null) return <div className="none"><p>There is no market of ours at this address, or this app hides it.</p><Link className="tx" to="/markets">See every market</Link></div>;
  return <div className="none" role="status">Reading this market from Testnet</div>;
}
