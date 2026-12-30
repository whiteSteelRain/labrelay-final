// LabRelay site actions for the official agentify-website/nsDeploy runtime.
// Manifest actions.module points here; names in actions.agentTools become website_<name>.
// All eligibility/booking decisions are deterministic code in core.js, never the LLM.
// NOTE: not yet wired to the official runtime (runtime/ not copied in) — see README.
import "./core.js";

const Core = globalThis.LabRelayCore;
let store = Core.createStore();
const receipts = {};

const reqProps = {
  instrument: { type: "string", description: "Instrument name, e.g. Confocal microscope" },
  hours: { type: "number", minimum: 1, maximum: 4 },
  budget: { type: "number", minimum: 0, description: "Budget in USD" },
  deadline: { type: "string", description: "YYYY-MM-DD" },
  training: { type: "string", enum: ["confocal-basic", "confocal-advanced"] },
};

export class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "list_slots", effect: "read",
      description: "List sandbox slots for one facility (north or river). Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false,
        properties: { facilityId: { type: "string", enum: ["north", "river"] } }, required: ["facilityId"] },
      execute: ({ facilityId }) => ({ ok: true, slots: store.slots.filter(s => s.facilityId === facilityId) }),
    });
    actions.register({
      name: "find_slots", effect: "read",
      description: "Deterministic hard-constraint match across facilities. Returns eligible slots cheapest-first and rejection reasons. Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false, properties: reqProps,
        required: ["instrument", "hours", "budget", "deadline", "training"] },
      execute: (req) => ({ ok: true, ...Core.findOptions(store, req) }),
    });
    actions.register({
      name: "validate_quote", effect: "read",
      description: "Re-check one slot against budget/deadline/training before booking. Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false,
        properties: { slotId: { type: "string" }, ...reqProps },
        required: ["slotId", "instrument", "hours", "budget", "deadline", "training"] },
      execute: ({ slotId, ...req }) => {
        const { eligible, rejected } = Core.findOptions(store, req);
        const hit = eligible.find(s => s.id === slotId);
        return hit ? { ok: true, slot: hit }
          : { ok: false, reason: (rejected.find(r => r.slot.id === slotId)?.reasons || ["not eligible"]).join("; ") };
      },
    });
    actions.register({
      name: "reserve_demo", effect: "irreversible",
      description: "Book a sandbox slot after user confirmation. Idempotent on idempotencyKey; re-checks price/taken at commit. No real booking or payment.",
      inputSchema: { type: "object", additionalProperties: false,
        properties: { slotId: { type: "string" }, idempotencyKey: { type: "string" }, ...reqProps },
        required: ["slotId", "idempotencyKey", "instrument", "hours", "budget", "deadline", "training"] },
      execute: ({ slotId, idempotencyKey, ...req }) => {
        const res = Core.reserve(store, slotId, idempotencyKey, req);
        if (res.ok) receipts[res.booking.id] = res.booking;
        return res.ok ? { ok: true, booking: res.booking, replayed: res.replayed }
                      : { ok: false, reason: res.code };
      },
    });
    actions.register({
      name: "get_receipt", effect: "read",
      description: "Look up a sandbox booking receipt by id. Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false,
        properties: { bookingId: { type: "string" } }, required: ["bookingId"] },
      execute: ({ bookingId }) => receipts[bookingId]
        ? { ok: true, booking: receipts[bookingId] } : { ok: false, reason: "receipt not found" },
    });
  }
}
export default SiteActions;
// The official runtime's loadActionModule requires a named registerActions export.
export const registerActions = (actions) => SiteActions.registerActions(actions);
