# Commerce System

A reference e-commerce system for studying architecture evolution from a modular monolith to event-driven integration.

## Status

The stack is chosen (.NET 8, EF Core, SQLite; Angular storefront planned, see
[ADR 0001](docs/decisions/0001-implementation-stack.md)). A runnable API exists with
health, correlation IDs, OpenAPI, a product query, durable idempotent checkout, and an
operator timeline. The sprint scope and API contract are in
[docs/contracts/v1.md](docs/contracts/v1.md).

## Architecture direction

- **Version 1 — Modular Monolith:** establish explicit commerce modules, in-process contracts, one deployable unit, and transactional boundaries.
- **Version 2 — Event Bus:** introduce asynchronous integration only where measured coupling, throughput, or reliability needs justify it.

The event bus is an evolution step, not a default requirement. Version 1 must expose module ownership and observable behavior before distributed messaging is introduced.

## Scope

The reference system covers the core commerce flow: catalog, pricing, inventory, cart, ordering, payment coordination, fulfillment, and customer notifications. It documents module responsibilities and cross-module contracts. The implementation stack is recorded in ADR 0001; broker and cloud provider choices remain deferred until evidenced.

## Start here

- [Architecture](docs/architecture.md)
- [Delivery roadmap](ROADMAP.md)
- [Delivery plan](PLAN.md)
- [Architecture diagrams](docs/diagrams.md)
- [Domain baseline](docs/domain-baseline.md)
- [Commerce contract v1](docs/contracts/v1.md)
- [Implementation stack decision](docs/decisions/0001-implementation-stack.md)
- [Checkout recovery runbook](docs/runbooks/checkout-recovery.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Prerequisites

- .NET 8 SDK
- Node 22 and npm
- Playwright Chromium, installed once: `cd web && npm ci && npx playwright install chromium`

## Verify

```bash
node scripts/verify.mjs
```

This single command runs, in order: restore and build, `dotnet test`, the Angular checks
(`npm ci`, lint, build), startup of the API (`http://127.0.0.1:5080`) and the storefront
(`http://127.0.0.1:4200`), the headless Playwright smoke test, and a secret scan of the
built bundle and the trace. It exits 0 on success and non-zero on any failing step. It uses
a random operator key and a temporary SQLite file, and it leaves no tracked changes.
CI runs the same command. If port 5080 or 4200 is busy it exits 2 and names the port. To use another API port, set `COMMERCE_API_PORT` (for example `5085`); the default stays 5080.

## Run locally

```bash
node scripts/start.mjs
```

Starts the API and the storefront, or exits 2 with `Port <n> is already in use` and starts
nothing. Set `Commerce__ApiKey` for the legacy checkout routes and `Commerce__OperatorKey`
for `GET /api/operator/orders` (`X-Operator-Key` header: 401 if missing or if no key is
configured, 403 if wrong). Neither has a default value.

The API exposes:

- `GET /health` (always returns `X-Correlation-Id`)
- `GET /api/products/9d67986b-9500-4527-858a-3118d1ac6a90`
- `POST /api/checkouts` with `Idempotency-Key` and `X-API-Key` headers
- `GET /api/orders/{orderId}/timeline` with an `X-API-Key` header
- `GET /api/operator/orders` with an `X-Operator-Key` header
- `/swagger`

The local SQLite files are disposable and excluded from version control.

## Accepted gap

Payments use a deterministic local adapter behind `IPaymentProvider`. No external
third-party payment sandbox is used in this public demo (decision D5).

## License

Licensed under the [MIT License](LICENSE).

## Verification & Milestones

- Run the repository verification script before opening a pull request to validate module boundaries, build health, and secret-scanning checks.
- Track active implementation milestones and acceptance criteria in `PLAN.md`, `ROADMAP.md`, and open `ECOM-*` GitHub issues.
