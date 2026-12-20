/* Pocket Garage handoff — sending side (HANDOFF-FORMAT.md v1.2 draft).
   Pure module: builds the envelope + URL for kind "timing-to-task"
   (a saved timing log entry -> a task + pre-filled log-service form
   in the Bike Maintenance Log). No DOM, no navigation — the app
   opens the URL.
   The helper has no roster: its log stores a free-text bike string
   per entry, and LOG_BIKES is suggestions only. So the sender asks
   which bike at send time: buildEnvelope throws unless the caller
   passes one of the three roster bikes the user just picked, and
   the UI never pre-selects one. The entry's recorded bike name is
   shown on the panel so the user can pick the matching one — but
   the sender never infers the roster key from the free-text name.
   An entry logged against "Other" (or any free text that is none of
   the three roster bikes) cannot be sent: buildEnvelope throws, and
   the panel offers no Send button. That job is logged in the bike
   log by hand.
   The payload is the log entry verbatim, plus two sender-derived
   fields from the helper's own cited tables: finalAdvanceDeg
   (Dyna curves 1-4 -> 35/35/32/30 from timing.js DYNA.curves;
   stock dynamic -> 20 factory BTDC; anything else null — curves
   5-8 are never sent) and source (the citation string). Never
   sends a jet size, a part number, or a price: a timing job has
   none. The suggested interval is the published factory check
   interval, 5,000 miles, cited — a suggestion the receiver
   pre-fills, never an invented per-bike interval. */
(function (root) {
  "use strict";
  /* Shared roster (HANDOFF-FORMAT.md section 5) — the same three
   * bikes as the Evo Diagnostic and the Dyno. The names here are
   * the timing helper's LOG_BIKES names, so they match what the
   * log shows; the roster key is what the receiver pins on. */
  /* Demo roster (Dec 20, 2026): ONE generic demo bike. The picker is
   * profile-driven — rosterFromBikes() turns the shared bike profile
   * (pocket-garage-bikes, same origin) into picker entries, so bikes
   * the rider adds later show up with no rework. With no profile on
   * this phone, the demo Fat Boy is the only entry. */
  var ROSTER = [
    { rosterKey: "b1", name: "1995 Harley-Davidson Fat Boy (demo)" }
  ];
  function rosterFromBikes(bikes) {
    if (!Array.isArray(bikes)) return ROSTER.slice();
    var out = [];
    bikes.forEach(function (b) {
      if (b && typeof b.key === "string" && b.key && typeof b.name === "string" && b.name) {
        out.push({ rosterKey: b.key, name: b.name });
      }
    });
    return out.length ? out : ROSTER.slice();
  }
  function profileRoster() {
    try {
      var raw = (typeof localStorage !== "undefined") && localStorage.getItem("pocket-garage-bikes");
      return rosterFromBikes(raw ? JSON.parse(raw) : null);
    } catch (e) { return ROSTER.slice(); }
  }
  var BIKE_LOG_URL = "https://joshuapopps.github.io/bike-maintenance-log-pwa/";
  /* Sender-derived numbers, from the helper's own cited tables in
   * timing.js. Kept as literals here (the dyno handoff.js pattern:
   * the sender module is self-contained) and cross-checked against
   * timing.js in test.js, so the two can never drift silently. */
  var DYNA_FINAL_ADVANCE_DEG = { 1: 35, 2: 35, 3: 32, 4: 30 };
  var STOCK_DYNAMIC_ADVANCE_DEG = 20; /* FACTORY.timingSettingDeg */
  var CHECK_INTERVAL_MILES = 5000; /* FACTORY.checkIntervalMiles */
  var SUGGESTED_TASK_NAME = "Ignition timing — check / adjust";
  var INTERVAL_SOURCE = "FSM #99482-98 Ch. 1 + Ch. 8: check timing every 5,000 miles";
  var DYNA_SOURCE = "Dynatek 2801103 Rev. C (curves/final advance)";
  var FSM_SOURCE = "FSM #99482-98 Ch. 1 + Ch. 8 (factory 20° BTDC check)";

  function base64url(str) {
    var b64;
    if (typeof Buffer !== "undefined") b64 = Buffer.from(str, "utf8").toString("base64");
    else b64 = btoa(unescape(encodeURIComponent(str)));
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function bikeForKey(rosterKey, roster) {
    var list = (roster && roster.length) ? roster : ROSTER;
    for (var i = 0; i < list.length; i++) {
      if (list[i].rosterKey === rosterKey) return list[i];
    }
    return null;
  }
  /* Only entries logged against one of the three roster bikes can
   * be sent. "Other" — or any free text that is none of the three —
   * has no roster key, so there is nothing to address the handoff
   * to. */
  function isSendableBike(entry, roster) {
    if (!entry || typeof entry.bike !== "string") return false;
    var list = (roster && roster.length) ? roster : profileRoster();
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === entry.bike) return true;
    }
    return false;
  }
  /* The entry must be a saved log entry — the same shape
   * validateLogEntry in timing.js accepts, except result/notes may
   * be empty strings (the receiver accepts an empty result). A
   * curve of 5-8 is refused here, before a link is ever built: the
   * instruction sheet gives no numbers for programmable curves. */
  function validEntry(entry) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return "that log entry is not an entry at all";
    if (typeof entry.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return "that log entry has no usable date";
    if (typeof entry.bike !== "string" || !entry.bike.trim()) return "that log entry names no bike";
    if (entry.ignition !== "stock" && entry.ignition !== "dyna-2000i") return "that log entry names an unknown ignition";
    if (entry.method !== "static" && entry.method !== "dynamic" && entry.method !== "check") return "that log entry names an unknown method";
    var curve = (entry.curve === undefined || entry.curve === null) ? null : entry.curve;
    if (curve !== null && (curve !== 1 && curve !== 2 && curve !== 3 && curve !== 4)) return "Dyna curve in a log entry must be 1–4";
    if (typeof entry.result !== "string") return "that log entry has no result";
    if (entry.notes !== undefined && entry.notes !== null && typeof entry.notes !== "string") return "that log entry has bad notes";
    return null;
  }
  /* Final advance, only from the sender's own cited tables. Dyna
   * curves 1-4 from DYNA.curves; stock dynamic from the factory
   * 20° BTDC setting. Anything else (a check with no adjustment,
   * a Dyna entry with no curve, static stock) is null — never
   * computed, never interpolated. */
  function finalAdvanceFor(entry) {
    if (entry.ignition === "dyna-2000i") {
      var curve = (entry.curve === undefined || entry.curve === null) ? null : entry.curve;
      if (curve === 1 || curve === 2 || curve === 3 || curve === 4) return DYNA_FINAL_ADVANCE_DEG[curve];
      return null;
    }
    if (entry.method === "dynamic") return STOCK_DYNAMIC_ADVANCE_DEG;
    return null;
  }
  function timingSourceFor(entry) {
    return (entry.ignition === "dyna-2000i" ? DYNA_SOURCE + "; " : "") + FSM_SOURCE;
  }
  function buildEnvelope(entry, bike, roster) {
    var problem = validEntry(entry);
    if (problem) throw new Error("cannot send this log entry: " + problem + ".");
    if (!isSendableBike(entry)) {
      throw new Error("This entry is logged against \u201C" + entry.bike +
        "\u201D, which is not on your bike roster — log that job in the Bike Log by hand.");
    }
    /* No bike, no send. The helper stores no roster key on an
     * entry and has no default, no "most recent", and no name
     * inference — the caller must pass a roster bike the user
     * just picked. */
    var rosterBike = bike && bike.rosterKey ? bikeForKey(bike.rosterKey, roster) : null;
    if (!rosterBike) {
      throw new Error("Pick which bike this timing job is for first — the timing helper does not know which bike a log entry belongs to.");
    }
    var curve = (entry.ignition === "dyna-2000i" &&
      (entry.curve !== undefined && entry.curve !== null)) ? entry.curve : null;
    return {
      format: "pocket-garage-handoff", version: 1, kind: "timing-to-task",
      sentAt: new Date().toISOString(), from: "ignition-timing-helper",
      bike: { rosterKey: rosterBike.rosterKey, name: rosterBike.name },
      payload: {
        timing: {
          date: entry.date,
          ignition: entry.ignition,
          method: entry.method,
          curve: curve,
          finalAdvanceDeg: finalAdvanceFor(entry),
          result: entry.result,
          notes: (entry.notes === undefined || entry.notes === null) ? "" : entry.notes,
          source: timingSourceFor(entry)
        },
        suggestedTaskName: SUGGESTED_TASK_NAME,
        suggestedIntervalMiles: CHECK_INTERVAL_MILES,
        intervalSource: INTERVAL_SOURCE
      }
    };
  }
  function buildUrl(entry, bike, roster) {
    var env = buildEnvelope(entry, bike, roster);
    var json = JSON.stringify(env);
    if (json.length > 8000) {
      throw new Error("That timing entry is too long to send — shorten the result or notes and try again.");
    }
    return BIKE_LOG_URL + "?handoff=" + base64url(json);
  }
  var api = {
    ROSTER: ROSTER, BIKE_LOG_URL: BIKE_LOG_URL,
    DYNA_FINAL_ADVANCE_DEG: DYNA_FINAL_ADVANCE_DEG,
    STOCK_DYNAMIC_ADVANCE_DEG: STOCK_DYNAMIC_ADVANCE_DEG,
    CHECK_INTERVAL_MILES: CHECK_INTERVAL_MILES,
    SUGGESTED_TASK_NAME: SUGGESTED_TASK_NAME,
    INTERVAL_SOURCE: INTERVAL_SOURCE,
    base64url: base64url, bikeForKey: bikeForKey, rosterFromBikes: rosterFromBikes, profileRoster: profileRoster,
    isSendableBike: isSendableBike, validEntry: validEntry,
    finalAdvanceFor: finalAdvanceFor, timingSourceFor: timingSourceFor,
    buildEnvelope: buildEnvelope, buildUrl: buildUrl
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Timing_Handoff = api;
})(typeof window !== "undefined" ? window : globalThis);
