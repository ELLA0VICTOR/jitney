import { contracts, trips } from "../../../evidence/testnet-run-2026-12-21T20-04-33-705Z.json";
import { deployment, jitneyId } from "./network";

export const seedOpen = deployment.seeded?.open;
export const seedSettled = deployment.seeded?.settled;
export const exampleUnfunded = deployment.jitney.id === jitneyId
  ? deployment.seeded?.unfunded ?? (contracts.jitney.id === jitneyId
    ? trips.find((trip) => trip.title === "Trip B" && trip.seated === 0)?.id : undefined)
  : undefined;
