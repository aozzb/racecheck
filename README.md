# racecheck

[![CI](https://github.com/aozzb/racecheck/actions/workflows/ci.yml/badge.svg)](https://github.com/aozzb/racecheck/actions/workflows/ci.yml)

**[View racecheck on npm](https://www.npmjs.com/package/racecheck)**

A command line tool that runs API tests from a YAML file and catches race conditions. It can send
the same request 50 times at once and check that it only took effect once.

Here it tests a coupon that should work only once, on an endpoint with a deliberate race condition:

```
PASS  reset the coupon (48 ms)
FAIL  coupon works only once (97 ms)
      responses: 50 x 201
      status 201: expected 1, got 50
      status 409: expected 49, got 0
FAIL  coupon was redeemed exactly once (3 ms)
      body.redemptions: expected 1, got 50

1 passed, 2 failed
```

## Why

Many APIs check something and then save it: is this coupon unused, is there enough stock, was this
payment already made? If two requests both check before either one saves, both succeed. Tests that
send one request at a time never see this bug.

## Quick start

You need Node.js 24.11 or newer. Create `tests.yml` for your own API:

```yaml
baseUrl: http://localhost:3000

tests:
  - name: coupon works only once
    request: POST /coupons/WELCOME/redeem
    race: 50
    expect:
      201: 1
      409: 49
```

Then run:

```
npx racecheck tests.yml
```

To try it without an API of your own, use the fake one in this repository:

```
git clone https://github.com/aozzb/racecheck.git
cd racecheck
npm install
node test/server.ts
```

In a second terminal:

```
npm run dev -- tests.yml
npm run dev -- race-broken.yml
```

The first file passes. The second is meant to fail, because it tests the broken endpoint.

## Test file format

Tests run in file order. Only the copies inside a `race` run at the same time.

```yaml
baseUrl: http://localhost:4000

tests:
  - name: login works
    request: POST /login
    body: { email: "a@test.com", password: "test123" }
    expect:
      status: 200
      body.user.email: "a@test.com"
    save:
      token: body.token

  - name: coupon works only once
    request: POST /coupons/WELCOME/redeem
    headers: { Authorization: "Bearer {{token}}" }
    race: 50
    expect:
      201: 1
      409: 49
```

| Field | Meaning |
|---|---|
| `name` | Shown in the results |
| `request` | Method and path, such as `POST /login` |
| `headers` | Optional. Values must be text |
| `body` | Optional. Objects and lists are sent as JSON |
| `expect` | Normal test: `status`, plus any `body.` paths to check. Other fields in the response are ignored |
| `save` | Optional. Saves values from the response, if the test passes. Not allowed on a race |
| `race` | Optional. How many copies to send at once, from 2 to 1000 |

In a race, `expect` lists how many times each status code should come back. The counts must add up
to `race`, and a status code that is not listed is a failure.

Use a saved value as `{{name}}` in the path, headers or body of a later test. If it was never saved,
that test fails and its request is not sent.

Each request times out after 10 seconds. Redirects are not followed, so you can check 3xx codes.

**Check what was saved, too.** Some APIs answer every duplicate with a success code, so add a normal
GET test after the race to check the real result.

| Exit code | Meaning |
|---|---|
| `0` | Every test passed |
| `1` | At least one test failed |
| `2` | Wrong arguments, or the file is missing or invalid |

## Experiments

**How often is a race caught?** Each cell is how many of 100 runs racecheck failed. The gap is the
time between the endpoint's check and its save.

| Endpoint | `race: 2` | `race: 10` | `race: 50` |
|---|---|---|---|
| Fixed (any failure would be wrong) | 0 | 0 | 0 |
| Broken, 20 ms gap | 99 | 100 | 100 |
| Broken, 1 ms gap | 99 | 99 | 100 |

**How close together are the requests?** Over 100 runs, the first and last of 50 requests reached
the server a median of 11.2 ms apart (95th percentile 12.9 ms, slowest 20.4 ms).

**Does it work on a real service?** I raced my
[webhook delivery service](https://github.com/aozzb/webhook-delivery-service), which uses
PostgreSQL. The same event with one idempotency key was sent 50 times at once, in 10 separate runs.
Each run stored exactly one event. Without the key, 50 events were stored and racecheck failed the
test.

All of this ran on one laptop, with the client and server on the same machine. Over a real network
the results will differ. See [the results](https://github.com/aozzb/racecheck/blob/main/docs/results.md)
for the raw data and how to repeat it.

## Known limitations

- A pass does not prove there is no race, only that none showed up in that run.
- The requests leave very close together, not at exactly the same instant.
- Tests change real data, so run them only against a local or test environment.
- If a `body.` check fails, the actual value is printed. Avoid checking secret fields.

## License

MIT
