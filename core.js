// LabRelay core: deterministic business logic. No LLM decides price, eligibility, or booking.
// Works in browser (window.LabRelayCore) and Node (module.exports) for tests.
(function (root) {
  "use strict";
  const FACILITIES = [
    { id: "north", name: "North Campus Core Facility", origin: "facility-a (sandbox)" },
    { id: "river", name: "Riverbend Shared Lab", origin: "facility-b (sandbox)" },
  ];
  // Sandbox inventory only. Real deployment: each facility serves its own slots.
  function seedSlots() {
    return [
      { id: "N1", facilityId: "north", instrument: "Confocal microscope", starts: "2027-01-06T09:00", hours: 2, price: 120, minTraining: "confocal-basic", taken: false },
      { id: "N2", facilityId: "north", instrument: "Confocal microscope", starts: "2027-01-07T13:00", hours: 2, price: 135, minTraining: "confocal-basic", taken: false },
      { id: "N3", facilityId: "north", instrument: "Confocal microscope", starts: "2027-01-08T09:00", hours: 3, price: 190, minTraining: "confocal-advanced", taken: false },
      { id: "R1", facilityId: "river", instrument: "Confocal microscope", starts: "2027-01-06T15:00", hours: 2, price: 145, minTraining: "confocal-basic", taken: false },
      { id: "R2", facilityId: "river", instrument: "Confocal microscope", starts: "2027-01-07T09:00", hours: 2, price: 110, minTraining: "confocal-basic", taken: false },
      { id: "R3", facilityId: "river", instrument: "Confocal microscope", starts: "2027-01-09T10:00", hours: 2, price: 98, minTraining: "confocal-basic", taken: false },
    ];
  }
  function createStore() {
    return { slots: seedSlots(), bookings: {}, byIdempotencyKey: {}, seq: 0 };
  }
  // Hard constraints only; returns eligible slots cheapest-first with rejection reasons for the rest.
  function findOptions(store, req) {
    const eligible = [], rejected = [];
    for (const s of store.slots) {
      const reasons = [];
      if (s.taken) reasons.push("slot already taken");
      if (s.instrument !== req.instrument) reasons.push("wrong instrument");
      if (s.hours < req.hours) reasons.push("shorter than requested");
      if (s.price > req.budget) reasons.push("over budget");
      if (s.starts.slice(0, 10) > req.deadline) reasons.push("after deadline");
      if (req.training !== s.minTraining && req.training !== "confocal-advanced") reasons.push("training requirement not met");
      (reasons.length ? rejected : eligible).push(reasons.length ? { slot: s, reasons } : s);
    }
    eligible.sort((a, b) => a.price - b.price || a.starts.localeCompare(b.starts));
    return { eligible, rejected };
  }
  // Write path: re-checks at commit time, idempotent on retry with same key.
  function reserve(store, slotId, idempotencyKey, req) {
    if (store.byIdempotencyKey[idempotencyKey]) return { ok: true, booking: store.byIdempotencyKey[idempotencyKey], replayed: true };
    const slot = store.slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, code: "NOT_FOUND" };
    if (slot.taken) return { ok: false, code: "SLOT_TAKEN" }; // caller may replan to next option
    if (slot.price > req.budget) return { ok: false, code: "OVER_BUDGET" };
    slot.taken = true;
    const booking = {
      id: "LR-" + String(++store.seq).padStart(4, "0"),
      slotId, facilityId: slot.facilityId, instrument: slot.instrument,
      starts: slot.starts, hours: slot.hours, price: slot.price,
      status: "confirmed (sandbox, no real booking or payment)",
    };
    store.bookings[booking.id] = booking;
    store.byIdempotencyKey[idempotencyKey] = booking;
    return { ok: true, booking, replayed: false };
  }
  const api = { FACILITIES, createStore, findOptions, reserve };
  if (typeof module !== "undefined") module.exports = api;
  root.LabRelayCore = api;
})(typeof window !== "undefined" ? window : globalThis);
