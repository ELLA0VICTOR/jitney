import { useEffect, useState } from "react";

const DIGITS = Array.from("0123456789");

function Reel({ digit }: { digit: number }) {
  // Starts at zero and rolls to its figure after the first paint.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(digit));
    return () => cancelAnimationFrame(frame);
  }, [digit]);
  return (
    <span className="dg" style={{ width: digit === 1 ? ".4em" : ".63em" }}>
      <span className="cl" style={{ transform: `translateY(${-shown * 10}%)` }}>
        {DIGITS.map((value) => <span key={value}>{value}</span>)}
      </span>
    </span>
  );
}

/** A number whose digits roll like a meter. */
export function Odometer({ value }: { value: string }) {
  return (
    <span className="odo" role="img" aria-label={value}>
      {Array.from(value).map((letter, at) => (
        /\d/.test(letter)
          ? <Reel key={`${value.length}-${at}`} digit={Number(letter)} />
          : <span key={`${value.length}-${at}`} className="chr">{letter}</span>
      ))}
    </span>
  );
}
