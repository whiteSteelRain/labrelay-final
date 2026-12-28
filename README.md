# LabRelay

**Your instrument failed. Your experiment doesn't have to.**

Open Agentic Web Challenge sandbox. All lab names, availability, identities, prices, credentials, bookings and receipts are simulated. The app contacts only its own local agents. It never charges a card or reserves a real instrument.

## Run locally

Use Node.js 22.12+ or 24. The download includes a built client. From the extracted labrelay directory run `node server.js` and visit http://localhost:3000. Set PORT to change the HTTP port. The server starts all three agents.

To rebuild from source use `npm ci` followed by `npm run dev`. This builds once and serves the result. For later frontend edits run `npm run build` and refresh. Restart Node for backend edits.

## Two-minute walkthrough

1. The console opens with a microscope offline and six replacement slots. Choose **Rejected** to see cost, deadline and training failures. Expand **Details** to inspect the checks. The pencil edits the budget, deadline and minimum session length.
2. Return to **All**. Select **Review** on Meridian BioLab, then **Approve & book**. Download the receipt.
3. In **Fault simulator**, trigger **Slot conflict**. Meridian reports the confirmed slot taken. LabRelay invalidates the receipt, fetches all catalogs again, checks all options and recommends Helix. No replacement is booked until you approve again.
4. Turn on **Revoke eligibility**. This removes FL-1 and leaves the staff-assisted Atlas session available. Turn on **Booking timeout** and approve Atlas. The simulated lab commits its reservation but returns a timeout. LabRelay recovers the receipt by looking up its original request token. Inspect **Activity log** for the sequence.
5. **Reset demo** restores the working home microscope, initial constraints, training and catalogs. Simulate an instrument failure to start again. Activating a conflict before approval instead simulates another researcher taking the slot immediately before the final eligibility check.

The clock starts on June 14, 2027 UTC and advances three seconds per logged event. The server keeps each browser's sandbox in memory, keyed by an HTTP-only session cookie. A server restart or roughly one hour of inactivity clears the session.

## Architecture

Three separate HTTP listeners on ephemeral loopback ports run in one Node process. Each owns its inventory and publishes its policy. The app exposes a facility view and read-only JSON catalog for each.

| Facility | View | Catalog | Training |
| --- | --- | --- | --- |
| Meridian BioLab | /facilities/meridian | /api/labs/meridian/catalog | FL-1 |
| Helix Imaging Core | /facilities/helix | /api/labs/helix/catalog | FL-1 standard or FL-2 advanced |
| Atlas Research Lab | /facilities/atlas | /api/labs/atlas/catalog | Safety, with an operator |

- `agents/` defines independent prices, slots and training rules. Each agent checks training and atomically reserves an available slot. A retry using the same token returns the same reservation.
- `relay.js` evaluates availability, full session price ≤ budget, session end ≤ deadline, booked hours ≥ required hours, and required credential membership. UTC timestamps have a fixed minute precision. The earliest eligible start wins, with price as the tie breaker. No model or external service makes decisions.
- `server.js` serves the React build and serializes changes per sandbox. Every approval requires a specific ID, explicit approval flag and the current state revision. New searches, edits or faults invalidate old revisions. The relay fetches fresh terms before committing. Facility rejection or displacement never transfers approval to another slot.
- `src/` contains the console, lab views, audit timeline, approval dialog and downloadable text receipts.

This demo models conflicts and a lost acknowledgment. The agents are local simulations with fixed catalogs. It has no persistent database, external lab integrations or real credential checks.

## Reproduce the comparison

Run `npm test` with Node, even without a dependency install. The test starts the same three HTTP agents on fresh ports, uses isolated inventories and runs each scenario with recovery disabled and enabled. The driver acts as the researcher and explicitly approves the earliest eligible offer each time a decision is requested. The baseline performs one search and booking attempt and stops on a fault. Success requires a receipt matching a single active, eligible reservation. A timeout with an unacknowledged reservation counts as unresolved.

| Scenario | Baseline | Recovery |
| --- | --- | --- |
| No fault | Confirmed | Confirmed |
| Conflict on approval | Unresolved | Confirmed |
| Confirmed slot taken | Unresolved | Confirmed |
| Booking response lost | Unresolved | Confirmed |
| Training revoked after booking | Unresolved | Confirmed |
| Two successive conflicts | Unresolved | Confirmed |

Observed in these fixtures, the baseline resolved 1 of 6 and recovery resolved 6 of 6. These are deterministic examples. If no eligible offer remains, the app stops without making a reservation. Tests also cover this case, boundary values, stale approvals, duplicate claims and session isolation.

For the browser checks, run `npm ci` then `npm run e2e`. Set CHROMIUM_PATH if your Chromium executable is outside /usr/bin/chromium. Playwright starts a separate instance and exercises the flow at 1280px and 390px.

The bundled microscope is an AI-generated illustration. Third-party license files for bundled fonts and client libraries are in `licenses/`.
