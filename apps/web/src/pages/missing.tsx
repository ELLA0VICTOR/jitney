import { Link } from "react-router-dom";

export default function Missing() {
  return <div className="none"><p>There is nothing at this address.</p><Link className="tx" to="/markets">See every market</Link></div>;
}
