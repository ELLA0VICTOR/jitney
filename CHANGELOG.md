# Changelog

## 2026-12-21 · Gate 1 · Pass

- Pass. Initialized the local Git repository, scaffolded the workspace, and pinned Soroban SDK 30.0.0, Stellar JS SDK 17.4.0, and Stellar CLI 30.0.1. Stellar’s Testnet table lists JS SDK 17.3.0. The Protocol 30 upgrade guide includes 17.4.0. The 30.1.0 Rust SDK and CLI and the 17.5.0 JS SDK are newer minor releases. [Software versions](https://developers.stellar.org/docs/networks/software-versions) · [Protocol 30 upgrade guide](https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide)
- Pass. Deployed JNY `CCTHC2CC5FPLEXD7I5OHZAKGI3OQG23XD3NF73FTDTBBJHJ7YENMJBP3` and Jitney `CAANNEBW777PZSWZ7HYNMYRXVZDHCE5HS6CSUHA2OW6MWWUWR76ISOZ2` on Stellar Testnet.
- Pass. Trip 1 seated five at 12 JNY. The operator received 60 JNY, and Riders 1 through 3 each received 8 JNY. Testnet simulation rejected Rider 1’s second claim with error 15, and all balances stayed unchanged.
- Pass. Trip 2 seated zero. The operator received zero, and all three riders recovered their caps of 20, 20 and 12 JNY.
- Pass. Recorded 35 confirmed transaction hashes with ledgers and links. Rejected simulations have an error code and ledger. [Gate 1 evidence](evidence/testnet-run-2026-12-21T19-18-17-435Z.json)

Commands included `npm.cmd install`, `cargo generate-lockfile`, `cargo fmt --check`, `npm.cmd run deploy`, and `npm.cmd run demo`. PowerShell’s script execution policy blocks `npm.ps1`, so the commands used the Windows `npm.cmd` launcher. The build used native Windows Rust 1.100.1 with its GNU host toolchain, the `wasm32v1-none` target, and the official Windows Stellar CLI archive. Cargo download timeouts were resolved by fetching the remaining crates from the official registry and verifying their checksums against `Cargo.lock`.

The deploy script uses `Keypair.random()` and friendbot to keep the deployer key in memory. Stellar CLI builds the Wasm and SDK 17.4.0 submits the Testnet deployments. The Soroban token client accepts ordinary address references for the recipient. The JS SDK exposes transaction hashes as byte arrays, which the script encodes as hex for RPC polling.
