/** Small parts that several screens share. */
import { peopleIn, type Ticket } from "@market/core";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { txLink } from "../lib/config.ts";
import type { Job } from "../lib/job.ts";
import { paintedWorld, requestWorld } from "../lib/worlds.ts";
import { Icon } from "./icons.tsx";

const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";

export function Face({ address, size }: { address: string; size: number }) {
  const pixels = Math.round(size * Math.min(2, devicePixelRatio || 1));
  const key = `${address}.${pixels}`;
  const [painted, setPainted] = useState<{ key: string; source: string }>();
  const source = paintedWorld(address, pixels) ?? (painted?.key === key ? painted.source : undefined);
  useEffect(() => {
    if (paintedWorld(address, pixels)) return undefined;
    return requestWorld(address, pixels, (picture) => setPainted({ key, source: picture }));
  }, [address, key, pixels]);
  return <img className="face" src={source ?? BLANK} alt="" width={size} height={size} />;
}

const PHOTOS = {
  street: "City street", library: "Library", workshop: "Workshop", harvest: "Field", microphone: "Microphone", cart: "Coffee",
  port: "Harbour", solar: "Solar panels", beans: "Coffee beans", cinema: "Cinema", nightbus: "Night bus", newspaper: "Newspaper",
} as const;
export const PHOTO_NAMES = Object.entries(PHOTOS);

/** A market can name any photo, so a name we don't have shows the street instead. */
export const Photo = ({ name }: { name: string }) =>
  <img className="photo" src={`/photos/${name in PHOTOS ? name : "street"}.jpg`} alt="" loading="lazy" />;

export function Crowd({ tickets, me, most, size }: { tickets: Pick<Ticket, "who">[]; me: string; most: number; size: number }) {
  const people = peopleIn(tickets).sort((a, b) => Number(b === me) - Number(a === me));
  const more = people.length - most;
  return (
    <div className="crowd">
      {people.length === 0 && <span>Nobody has joined yet</span>}
      {people.length > 0 && <span>{people.slice(0, most).map((address) => <Face key={address} address={address} size={size} />)}</span>}
      {more > 0 && <span>+{more} more</span>}
    </div>
  );
}

export const Kv = ({ rows }: { rows: ([string, ReactNode] | false | undefined)[] }) => (
  <div className="kv">{rows.map((row) => row && <div key={row[0]}><span>{row[0]}</span><b>{row[1]}</b></div>)}</div>
);

export const TxLink = ({ hash, children = "See it on Testnet" }: { hash: string; children?: ReactNode }) =>
  <a href={txLink(hash)} target="_blank" rel="noreferrer">{children}</a>;

/** What is happening right now, line by line, with a link as soon as there is a transaction. */
export function Steps({ job }: { job: Pick<Job, "busy" | "lines" | "error"> }) {
  return (
    <>
      {job.lines.length > 0 && (
        <ol className="log" aria-live="polite">
          {job.lines.map(({ text, hash, done }, index) => {
            const finished = done || index < job.lines.length - 1 && !hash;
            return (
              <li key={index} data-now={job.busy && !finished}>
                {finished ? <Icon name="check" /> : <i aria-hidden="true" />}
                <span>{text}{hash && <Fragment><br /><TxLink hash={hash}>{done ? "Confirmed. See it on Testnet" : "Sent. See it on Testnet"}</TxLink></Fragment>}</span>
              </li>
            );
          })}
        </ol>
      )}
      {job.error && <p className="err" role="alert">{job.error}</p>}
    </>
  );
}

export const Trouble = ({ text, retry }: { text: string; retry: () => void }) => (
  <div className="none" role="alert"><p>{text}</p><button className="tx" onClick={retry}>Try again</button></div>
);
