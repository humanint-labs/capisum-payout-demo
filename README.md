# Capisum payout demo

A standalone, dependency-free local NGN / USDT withdrawal demo. GitHub hosts the source; Node.js 20 or newer is required to run it.

1. Copy `config.example.js` to `config.js`.
2. Enter your staging Capisum API key. Optionally set a provider (Capisum's currency routing default wins) and port.
3. Run `node server.js` and open `http://127.0.0.1:3003`.

Use a connected staging provider. Account resolution requires the corresponding Capisum entitlement. USDT amounts use 8 decimal minor units; NGN uses 2. Network availability depends on the connected provider.

The server binds to loopback. Keep it local: this demo has no user authentication. `config.js` is ignored and never served. Only two explicit frontend files are served; API keys are attached server-side. Do not publish your config or use a production key for demonstration.

Verify NGN beneficiaries, confirm the browser prompt, then submit. Submitted references and idempotency keys remain in session storage across reloads. On timeout or error, use **Check status**; a missing reference may still be processing. There is no automatic retry. Resolve uncertain submissions before choosing **New withdrawal**. Closing the browser session may clear the retained reference; record it independently if needed.

Run `npm test` for stub-upstream checks. Tests never call Capisum or send real payouts.
