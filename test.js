/* Engine tests — Ignition Timing Helper.
 * Run: node test.js   (no dependencies, Node 18+) */
'use strict';
var T = require('./timing.js');

var passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}
function throws(name, fn) {
  try { fn(); check(name, false, 'did not throw'); }
  catch (e) { check(name, true); }
}

console.log('Dyna 2000i switch configurator');
var c1 = T.dynaSwitches({ curve: 1, revLimit: 6000, voes: 'normal', firing: 'dual' });
check('curve 1: SW2 OFF, SW3 OFF', c1.switches.s2 === 'OFF' && c1.switches.s3 === 'OFF');
check('curve 1: final advance 35°', c1.finalAdvanceDeg === 35);
check('curve 1: total retard 10°', c1.totalRetardDeg === 10);
check('6000 rpm: SW4 OFF, SW5 OFF', c1.switches.s4 === 'OFF' && c1.switches.s5 === 'OFF');
check('normal VOES: SW1 OFF', c1.switches.s1 === 'OFF');
check('dual fire: SW6 OFF', c1.switches.s6 === 'OFF');
check('rev application is stock motor', c1.revApplication === 'Stock motor');

var c2 = T.dynaSwitches({ curve: 2, revLimit: 6500, voes: 'normal', firing: 'single' });
check('curve 2: SW2 ON, SW3 OFF', c2.switches.s2 === 'ON' && c2.switches.s3 === 'OFF');
check('6500 rpm: SW4 ON, SW5 OFF', c2.switches.s4 === 'ON' && c2.switches.s5 === 'OFF');
check('single fire: SW6 ON', c2.switches.s6 === 'ON');

var c3 = T.dynaSwitches({ curve: 3, revLimit: 7000, voes: 'retard', firing: 'single' });
check('curve 3: SW2 OFF, SW3 ON', c3.switches.s2 === 'OFF' && c3.switches.s3 === 'ON');
check('curve 3: final advance 32°', c3.finalAdvanceDeg === 32);
check('curve 3: total retard 7°', c3.totalRetardDeg === 7);
check('7000 rpm: SW4 OFF, SW5 ON', c3.switches.s4 === 'OFF' && c3.switches.s5 === 'ON');
check('retard VOES: SW1 ON', c3.switches.s1 === 'ON');
check('retard limit is 25°', c3.retardLimitDeg === 25);
check('retard note warns not to connect a VOES',
  c3.voesNote.indexOf('do NOT connect it to a VOES') !== -1);

var c4 = T.dynaSwitches({ curve: 4, revLimit: 7500, voes: 'normal', firing: 'dual' });
check('curve 4: SW2 ON, SW3 ON', c4.switches.s2 === 'ON' && c4.switches.s3 === 'ON');
check('curve 4: final advance 30°', c4.finalAdvanceDeg === 30);
check('curve 4: total retard 5°', c4.totalRetardDeg === 5);
check('7500 rpm: SW4 ON, SW5 ON', c4.switches.s4 === 'ON' && c4.switches.s5 === 'ON');
check('7500 application warns about valve train',
  c4.revApplication.indexOf("don't like") !== -1);
check('every config reminds about the power cycle',
  c4.reminder.indexOf('power cycle') !== -1);

throws('curve 5 rejected (programmable only)', function () {
  T.dynaSwitches({ curve: 5, revLimit: 6000, voes: 'normal', firing: 'dual' });
});
throws('curve 0 rejected', function () {
  T.dynaSwitches({ curve: 0, revLimit: 6000, voes: 'normal', firing: 'dual' });
});
throws('rev limit 5500 rejected', function () {
  T.dynaSwitches({ curve: 2, revLimit: 5500, voes: 'normal', firing: 'dual' });
});
throws('bad VOES mode rejected', function () {
  T.dynaSwitches({ curve: 2, revLimit: 6000, voes: 'maybe', firing: 'dual' });
});
throws('bad firing mode rejected', function () {
  T.dynaSwitches({ curve: 2, revLimit: 6000, voes: 'normal', firing: 'triple' });
});

console.log('Curve suggestions');
check('stock build starts on curve 2', T.suggestCurve('stock').curve === 2);
check('built motor starts on curve 3', T.suggestCurve('built').curve === 3);
check('detonating motor steps to curve 3', T.suggestCurve('detonates').curve === 3);
check('still detonating steps to curve 4', T.suggestCurve('still-detonates').curve === 4);
throws('unknown build rejected', function () { T.suggestCurve('nitrous'); });

console.log('Coil picker');
var dc = T.coilPick('dual', 1);
check('dual-fire single-plug: DC6-1 or stock coil', dc.coils.indexOf('DC6-1') !== -1);
var dd = T.coilPick('dual', 2);
check('dual-fire dual-plug: two DC2-1 in series', dd.coils.indexOf('DC2-1') !== -1 && dd.coils.indexOf('series') !== -1);
var sc = T.coilPick('single', 1);
check('single-fire single-plug: DC6-5', sc.coils.indexOf('DC6-5') !== -1);
var sd = T.coilPick('single', 2);
check('single-fire dual-plug: DC1-1 or DC6-4', sd.coils.indexOf('DC1-1') !== -1);
check('every coil pick states the 2.5–3.5 ohm range',
  dc.primaryOhms[0] === 2.5 && dc.primaryOhms[1] === 3.5);
throws('coil pick rejects 3 plugs', function () { T.coilPick('dual', 3); });

console.log('Flywheel mark math');
var arc = T.markArc(8.5, 20);
check('20° on an 8.5 in flywheel ≈ 1.48 in',
  Math.abs(arc.inches - 1.48) < 0.01, 'got ' + arc.inches);
check('arc mm comes from unrounded inches (exact arc × 25.4)',
  Math.abs(arc.mm - (Math.PI * 8.5 * 20 / 360) * 25.4) < 0.01, 'got ' + arc.mm);
check('0° is 0 arc', T.markArc(8.5, 0).inches === 0);
check('360° is the full circumference',
  Math.abs(T.markArc(8.5, 360).inches - Math.PI * 8.5) < 0.01);
check('markDegrees inverts markArc (within rounding — 2-decimal inches cost ~0.05°)',
  Math.abs(T.markDegrees(8.5, T.markArc(8.5, 20).inches) - 20) < 0.1);
check('1° on an 8.5 in flywheel ≈ 0.07 in',
  Math.abs(T.oneDegreeArc(8.5).inches - 0.07) < 0.01, 'got ' + T.oneDegreeArc(8.5).inches);
throws('markArc rejects zero diameter', function () { T.markArc(0, 20); });
throws('markArc rejects >360°', function () { T.markArc(8.5, 361); });
throws('markDegrees rejects negative arc', function () { T.markDegrees(8.5, -1); });

console.log('Coil resistance check (factory spec)');
var ok = T.coilCheck(2.8, 11000);
check('2.8 Ω / 11,000 Ω passes', ok.ok === true);
check('in-spec primary flagged ok', ok.primary.ok === true);
check('in-spec secondary flagged ok', ok.secondary.ok === true);
var badP = T.coilCheck(1.2, 11000);
check('1.2 Ω primary fails', badP.ok === false && badP.primary.ok === false);
var badS = T.coilCheck(2.8, 8000);
check('8,000 Ω secondary fails', badS.ok === false && badS.secondary.ok === false);
var primOnly = T.coilCheck(3.0, null);
check('primary-only check works', primOnly.ok === true && primOnly.secondary === null);
check('boundary 2.5 Ω passes', T.coilCheck(2.5, null).ok === true);
check('boundary 3.1 Ω passes', T.coilCheck(3.1, null).ok === true);
check('3.2 Ω primary fails factory spec (but is in Dyna range — verdict says factory)',
  T.coilCheck(3.2, null).ok === false);
check('3.2 Ω primary reports dynaOk against the 2.5–3.5 Dyna range',
  T.coilCheck(3.2, null).primary.dynaOk === true &&
  T.coilCheck(3.2, null).primary.dynaSpec[0] === 2.5 &&
  T.coilCheck(3.2, null).primary.dynaSpec[1] === 3.5);
check('3.5 Ω boundary is dynaOk, 3.6 Ω is not',
  T.coilCheck(3.5, null).primary.dynaOk === true &&
  T.coilCheck(3.6, null).primary.dynaOk === false);
check('3.2 Ω verdict accepts it for a 2000i instead of saying replace',
  T.coilCheck(3.2, 11000).verdict.indexOf('Dyna 2000i') >= 0 &&
  T.coilCheck(3.2, 11000).verdict.indexOf('replace the coil') < 0);
check('bad secondary still says replace even with a Dyna-range primary',
  T.coilCheck(3.2, 8000).verdict.indexOf('replace the coil') >= 0);
check('factory spec values unchanged (2.5–3.1 / 10,000–12,500)',
  T.FACTORY.coilPrimaryOhms[0] === 2.5 && T.FACTORY.coilPrimaryOhms[1] === 3.1 &&
  T.FACTORY.coilSecondaryOhms[0] === 10000 && T.FACTORY.coilSecondaryOhms[1] === 12500);
throws('coil check with no measurements throws', function () { T.coilCheck(null, null); });
throws('coil check rejects non-numbers', function () { T.coilCheck('x', null); });

console.log('V.O.E.S. vacuum check (factory spec)');
var v = T.voesCheck(4.0, 0.5);
check('4.0 inHg, 0.5 Ω: closed in range', v.ok === true);
check('closing range is 3.5–4.5 inHg', v.spec[0] === 3.5 && v.spec[1] === 4.5);
var vEarly = T.voesCheck(2.0, 0.5);
check('closed at 2.0 inHg: too early', vEarly.ok === false);
var vLate = T.voesCheck(6.0, 999);
check('open at 6.0 inHg: failed to close', vLate.ok === false);
var vRest = T.voesCheck(0, 999);
check('open at rest is correct', vRest.ok === true);
var vRestBad = T.voesCheck(0, 0.2);
check('closed at rest is a bad VOES', vRestBad.ok === false);
throws('VOES check rejects negative vacuum', function () { T.voesCheck(-1, 0); });

console.log('LED decoder');
check('rapid flash means over-current',
  T.ledMeaning('rapid-flash').indexOf('Over-current') !== -1 ||
  T.ledMeaning('rapid-flash').indexOf('over-current') !== -1);
check('cranking blink cites 45° BTDC',
  T.ledMeaning('blinks-while-cranking').indexOf('45') !== -1);
check('power-on blink is the self test',
  T.ledMeaning('power-on-blink').indexOf('self test') !== -1);
throws('unknown LED pattern rejected', function () { T.ledMeaning('purple'); });

console.log('Factory data sanity');
check('factory timing is 20° BTDC', T.FACTORY.timingSettingDeg === 20);
check('factory timing rpm window 1050–1500',
  T.FACTORY.timingSettingRpmLow === 1050 && T.FACTORY.timingSettingRpmHigh === 1500);
check('sensor plate torque 15–30 in-lbs',
  T.FACTORY.sensorPlateTorque.inLbs[0] === 15 && T.FACTORY.sensorPlateTorque.inLbs[1] === 30);
check('inner cover torque 12–20 in-lbs',
  T.FACTORY.innerCoverTorque.inLbs[0] === 12 && T.FACTORY.innerCoverTorque.inLbs[1] === 20);
check('VOES closes at 3.5–4.5 inHg',
  T.FACTORY.voesCloseInHg[0] === 3.5 && T.FACTORY.voesCloseInHg[1] === 4.5);
check('plug gap 0.038–0.043 in',
  T.FACTORY.plugGapIn[0] === 0.038 && T.FACTORY.plugGapIn[1] === 0.043);
check('Dyna rotor is HD 32402-83', T.DYNA.rotor.indexOf('32402-83') !== -1);
check('Dyna dynamic check is 35° by 1500 rpm',
  T.DYNA.dynamicCheck.advanceDeg === 35 && T.DYNA.dynamicCheck.rpm === 1500);
check('Dyna lists 8 curves total', T.DYNA.curveCount === 8);

console.log('Log validation');
check('good entry validates', T.validateLogEntry({
  date: '2026-11-18', bike: '1990 Softail', ignition: 'dyna-2000i',
  method: 'dynamic', curve: 2, result: 'Full advance mark centered above 1500 rpm'
}) === true);
check('stock entry without curve validates', T.validateLogEntry({
  date: '2026-11-18', bike: '1995 Fat Boy', ignition: 'stock',
  method: 'static', curve: null, result: '20° mark centered at 1200 rpm'
}) === true);
throws('log entry rejects bad date', function () {
  T.validateLogEntry({ date: 'Nov 18', bike: 'x', ignition: 'stock', method: 'static', result: 'ok' });
});
throws('log entry rejects curve 5', function () {
  T.validateLogEntry({ date: '2026-11-18', bike: 'x', ignition: 'dyna-2000i', method: 'dynamic', curve: 5, result: 'ok' });
});
throws('log entry rejects empty result', function () {
  T.validateLogEntry({ date: '2026-11-18', bike: 'x', ignition: 'stock', method: 'static', result: '  ' });
});

/* Handoff — send a log entry to the Bike Log (kind timing-to-task). */
var fs = require('fs');
var path = require('path');
var _sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
var _html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
var _appjs = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
var H = require('./handoff.js');
var BikeLog = require('../bike-maintenance-log-pwa/app.js');

function sampleEntry(overrides) {
  var e = {
    date: '2026-11-25', bike: '1995 Harley-Davidson Fat Boy (demo)', ignition: 'dyna-2000i',
    method: 'dynamic', curve: 2,
    result: 'Mark centered at full advance, no ping on a test ride.',
    notes: 'Switched from curve 3 after pinging on curve 2 was cured — recheck after 500 miles.'
  };
  if (overrides) Object.keys(overrides).forEach(function (k) { e[k] = overrides[k]; });
  return e;
}

console.log('Handoff — timing entry to bike log');
check('handoff demo roster is the single Fat Boy; profile extends it',
  H.ROSTER.map(function (b) { return b.rosterKey; }).join(',') === 'b1' &&
  H.ROSTER[0].name === '1995 Harley-Davidson Fat Boy (demo)' &&
  H.rosterFromBikes([{ key: 'b7', name: 'My Bike' }])[0].name === 'My Bike');
check('handoff derived final-advance table matches timing.js DYNA.curves',
  [1, 2, 3, 4].every(function (c) { return H.DYNA_FINAL_ADVANCE_DEG[c] === T.DYNA.curves[c].finalDeg; }));
check('handoff stock advance and check interval match timing.js FACTORY',
  H.STOCK_DYNAMIC_ADVANCE_DEG === T.FACTORY.timingSettingDeg &&
  H.CHECK_INTERVAL_MILES === T.FACTORY.checkIntervalMiles);
check('finalAdvanceFor: Dyna curves 1–4 map 35/35/32/30',
  H.finalAdvanceFor(sampleEntry({ curve: 1 })) === 35 &&
  H.finalAdvanceFor(sampleEntry({ curve: 2 })) === 35 &&
  H.finalAdvanceFor(sampleEntry({ curve: 3 })) === 32 &&
  H.finalAdvanceFor(sampleEntry({ curve: 4 })) === 30);
check('finalAdvanceFor: stock dynamic is the factory 20° BTDC',
  H.finalAdvanceFor(sampleEntry({ ignition: 'stock', curve: null })) === 20);
check('finalAdvanceFor: stock check, stock static, and Dyna with no curve are null',
  H.finalAdvanceFor(sampleEntry({ ignition: 'stock', method: 'check', curve: null })) === null &&
  H.finalAdvanceFor(sampleEntry({ ignition: 'stock', method: 'static', curve: null })) === null &&
  H.finalAdvanceFor(sampleEntry({ curve: null })) === null);
check('entry is sendable only for a roster bike',
  H.isSendableBike(sampleEntry()) === true &&
  H.isSendableBike(sampleEntry({ bike: 'Other' })) === false &&
  H.isSendableBike(sampleEntry({ bike: 'Fat Boy' })) === false &&
  H.isSendableBike(sampleEntry({ bike: '1995 Fat Boy Bobber' })) === false);
(function () {
  var env = H.buildEnvelope(sampleEntry(), { rosterKey: 'b1' });
  check('handoff envelope carries the entry verbatim plus the derived fields',
    env.format === 'pocket-garage-handoff' && env.version === 1 &&
    env.kind === 'timing-to-task' && env.from === 'ignition-timing-helper' &&
    env.bike.rosterKey === 'b1' && env.bike.name === '1995 Harley-Davidson Fat Boy (demo)' &&
    env.payload.timing.date === '2026-11-25' &&
    env.payload.timing.ignition === 'dyna-2000i' &&
    env.payload.timing.method === 'dynamic' && env.payload.timing.curve === 2 &&
    env.payload.timing.finalAdvanceDeg === 35 &&
    env.payload.timing.result === 'Mark centered at full advance, no ping on a test ride.' &&
    env.payload.timing.notes.indexOf('Switched from curve 3') === 0 &&
    env.payload.timing.source === 'Dynatek 2801103 Rev. C (curves/final advance); FSM #99482-98 Ch. 1 + Ch. 8 (factory 20° BTDC check)');
  check('handoff envelope carries the cited 5,000-mile suggestion, never an invented interval',
    env.payload.suggestedTaskName === 'Ignition timing — check / adjust' &&
    env.payload.suggestedIntervalMiles === 5000 &&
    env.payload.intervalSource === 'FSM #99482-98 Ch. 1 + Ch. 8: check timing every 5,000 miles');
  check('stock entry sends curve null and the FSM-only source',
    (function () {
      var s = H.buildEnvelope(sampleEntry({ ignition: 'stock', method: 'dynamic', curve: null }), { rosterKey: 'b1' });
      return s.payload.timing.curve === null && s.payload.timing.finalAdvanceDeg === 20 &&
        s.payload.timing.source === 'FSM #99482-98 Ch. 1 + Ch. 8 (factory 20° BTDC check)';
    })());
  check('handoff envelope carries no jet size, part number, or price',
    JSON.stringify(env).toLowerCase().indexOf('jet') < 0 &&
    JSON.stringify(env).indexOf('$') < 0);
})();
throws('buildEnvelope throws with no bike picked', function () {
  H.buildEnvelope(sampleEntry(), null);
});
throws('buildEnvelope throws with an unknown roster key', function () {
  H.buildEnvelope(sampleEntry(), { rosterKey: 'b9', name: 'No Such Bike' });
});
throws('buildEnvelope throws with an Other bike', function () {
  H.buildEnvelope(sampleEntry({ bike: 'Other' }), { rosterKey: 'b1' });
});
throws('buildEnvelope throws with a free-text bike that is none of the three', function () {
  H.buildEnvelope(sampleEntry({ bike: 'Fat Boy' }), { rosterKey: 'b1' });
});
throws('buildEnvelope throws with a Dyna curve of 5', function () {
  H.buildEnvelope(sampleEntry({ curve: 5 }), { rosterKey: 'b1' });
});
throws('buildEnvelope throws with a bad date', function () {
  H.buildEnvelope(sampleEntry({ date: 'Nov 25' }), { rosterKey: 'b1' });
});
(function () {
  var url = H.buildUrl(sampleEntry(), { rosterKey: 'b1' });
  check('handoff url targets the bike log and round-trips through base64url',
    url.indexOf('https://joshuapopps.github.io/bike-maintenance-log-pwa/?handoff=') === 0 &&
    /^[-A-Za-z0-9_]+$/.test(url.split('handoff=')[1]));
  var parsed = BikeLog.parsePocketHandoff(url.split('handoff=')[1]);
  check('sent envelope passes the real bike-log receiver end to end',
    parsed.kind === 'timing-to-task' && parsed.payload.timing.finalAdvanceDeg === 35 &&
    parsed.payload.suggestedIntervalMiles === 5000);
  var store = BikeLog.emptyStore();
  var rb = BikeLog.addBike(store, { name: '1995 Harley-Davidson Fat Boy (demo)', odometer: '10000' });
  var rid = Object.keys(store.bikes).filter(function (id) { return store.bikes[id] === rb; })[0];
  var res = BikeLog.resolvePocketHandoffBike(store, parsed);
  check('sent envelope resolves by name to the Fat Boy',
    res.status === 'matched' && res.via === 'name' && res.bikeId === rid);
  var draft = BikeLog.taskFromHandoff(store, parsed, rid);
  check('sent envelope drafts the timing task with the timing citation',
    draft.name === 'Ignition timing — check / adjust' && draft.existingTaskId === null &&
    draft.notes.indexOf('From the Ignition Timing Helper, 2026-11-25:') === 0);
  throws('buildUrl refuses an over-long entry instead of truncating it', function () {
    H.buildUrl(sampleEntry({ result: new Array(9000).join('x') }), { rosterKey: 'b1' });
  });
})();
check('handoff wiring: log rows offer Send, the panel asks, send stays blocked',
  _html.indexOf('src="handoff.js"') >= 0 &&
  _html.indexOf('id="send-panel"') >= 0 &&
  _appjs.indexOf('Send to Bike Log') >= 0 &&
  _appjs.indexOf('name="send-bike"') >= 0 &&
  _appjs.indexOf('id="send-to-bikelog" disabled') >= 0 &&
  _appjs.indexOf('Timing_Handoff.buildUrl') >= 0 &&
  _appjs.indexOf('window.location.href') >= 0);
check('sw.js precaches handoff.js', _sw.indexOf('handoff.js') >= 0);

/* Service-worker update button wiring (sw-update.js). */
check('sw.js caches v14', _sw.indexOf('ignition-timing-helper-v15') >= 0);
check('sw.js activate deletes only own-prefix caches',
  _sw.indexOf("k !== CACHE && k.indexOf('ignition-timing-helper-') === 0") >= 0);
check('sw.js precaches sw-update.js', _sw.indexOf('sw-update.js') >= 0);
check('sw.js has the SKIP_WAITING message handler',
  _sw.indexOf("addEventListener('message'") >= 0 && _sw.indexOf('SKIP_WAITING') >= 0);
check('sw.js does not call skipWaiting on install',
  (_sw.split('self.skipWaiting()').length - 1) === 1, 'self.skipWaiting() count: ' + (_sw.split('self.skipWaiting()').length - 1));
check('index.html loads sw-update.js before app.js',
  _html.indexOf('src="sw-update.js"') >= 0 &&
  _html.indexOf('src="sw-update.js"') < _html.indexOf('src="app.js"'));
check('app.js calls PG_SWUpdate.init', _appjs.indexOf('PG_SWUpdate.init') >= 0);
check('sw-update.js vendored byte-identical to canonical',
  fs.readFileSync(path.join(__dirname, 'sw-update.js'), 'utf8') ===
  fs.readFileSync(path.join(__dirname, '..', '..', 'sw-update.js'), 'utf8'));

check('LICENSE, NOTICE.md, and non-affiliation disclaimer ship',
  require('fs').readFileSync(__dirname + '/LICENSE', 'utf8').indexOf('MIT License') === 0 &&
  require('fs').readFileSync(__dirname + '/NOTICE.md', 'utf8').indexOf('SIL Open Font License 1.1') >= 0 &&
  require('fs').readFileSync(__dirname + '/index.html', 'utf8')
    .indexOf('Not affiliated with or endorsed by Harley-Davidson') >= 0);
console.log('\n' + passed + ' passed, ' + failed + ' failed.');
process.exit(failed ? 1 : 0);
