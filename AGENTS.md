# Jitney build and run

Use Node 22.12 or later. From the repository root, run:

```sh
npm install
npm run demo
npm run dev -w apps/web
```

In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`. The demo uses the Testnet contract IDs in `deployments/testnet.json`.

For contracts, install stable Rust, `rustfmt`, `clippy`, the `wasm32v1-none` target and Stellar CLI 30.0.1. Use native Windows Rust with a supported linker on Windows.

```sh
rustup target add wasm32v1-none
cargo fmt --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --locked
stellar contract build --locked
npm run typecheck
npm test
npm run build -w apps/web
```

`npm run deploy` builds, regenerates bindings and deploys to Testnet. `npm run seed` creates the two home-page trips. `npm run verify -- <tripId>` reads state and receipts.

Public environment overrides are `PUBLIC_RPC_URL`, `PUBLIC_NETWORK_PASSPHRASE`, `PUBLIC_JITNEY_CONTRACT_ID`, and `PUBLIC_TOKEN_CONTRACT_ID`. A local override file at the repository root is optional.

- `contracts/` contains the escrow and demo token contracts.
- `packages/core/` contains the TypeScript selection and preview mirror and Rust vectors.
- `packages/bindings/` contains generated contract clients.
- `apps/web/` contains the Vite and React SPA.
- `scripts/` contains the deployment, seed, demo and inspection commands.
- `deployments/` and `evidence/` contain public Testnet deployment and proof data.
