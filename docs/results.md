# Results

Every number here comes from a file in `docs/experiments/`. Everything ran on one laptop (AMD Ryzen 5
7530U, Windows, Node 26.15.1), with the client and server on the same machine.

## 1. How often is a race caught?

Runs that racecheck failed, out of 100:

| Endpoint | `race: 2` | `race: 10` | `race: 50` |
|---|---|---|---|
| Fixed | 0 | 0 | 0 |
| Broken, 20 ms gap | 99 | 100 | 100 |
| Broken, 1 ms gap | 99 | 99 | 100 |

- The fixed endpoint was never wrongly failed in 300 runs.
- The broken endpoint was caught in 597 of 600 runs. All 3 misses were with 2 or 10 copies.
- With a 1 ms gap and 50 copies, only 2 to 6 requests got through in each run. The race is still
  caught, but by a smaller margin than with a 20 ms gap.

Raw data: `detection.csv`, `detection-summary.txt`. Repeat with `npm run experiment:detection`.

## 2. How close together do 50 requests arrive?

Time from the first to the last request reaching the server, over 100 runs:

| Fastest | Median | 95th percentile | Slowest |
|---|---|---|---|
| 8.8 ms | 11.2 ms | 12.9 ms | 20.4 ms |

This is measured when the server starts handling each request, so it includes the server's own work.

Raw data: `arrival-spread.csv`, `arrival-spread-summary.txt`. Repeat with
`npm run experiment:arrival`.

## 3. Webhook delivery service

The same event was sent 50 times at once to a local copy of
[webhook-delivery-service](https://github.com/aozzb/webhook-delivery-service).

| Test | Runs | Responses in each run | Events stored in each run |
|---|---|---|---|
| With an idempotency key | 10 | 1 x 202, 49 x 200 | 1 |
| Without a key | 1 | 50 x 202 | 50 |

The service has no route that lists events, so the stored events were counted in its database.

Raw data: `webhook.yml`, `webhook-without-key.yml`, `webhook-output.txt`. To repeat it, start that
service locally and run `npm run dev -- docs/experiments/webhook.yml`.
