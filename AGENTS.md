# Running this repository

Node 22.18 or newer. In PowerShell, use `npm.cmd` if `npm` is blocked.

```sh
npm install
npm run demo        # five real rounds on Testnet, three to five minutes, exits with an error if a balance is off
npm run dev         # the web app at http://127.0.0.1:5173
npm run lint
npm run typecheck
npm test
npm run build
```

The contracts need stable Rust with the `wasm32v1-none` target, and Stellar CLI 30.0.1.

```sh
npm run build:contracts   # first, because the tests load the compiled contracts
cargo test --locked
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo fmt --check
npm run break-rules
```

Scripts that spend test XLM keep their keys in `.secrets/`, which git ignores. Everything is on Stellar Testnet.
