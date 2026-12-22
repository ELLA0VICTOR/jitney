import { Link } from "react-router-dom";

export default function Missing() {
  return <div className="none"><h1>There is nothing at this address.</h1><Link className="tx" to="/markets">See every market</Link></div>;
}
