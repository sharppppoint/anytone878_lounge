const assert = require('node:assert/strict');
const Pos = require('../position.js');

const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const throws = (fn) => assert.throws(fn, Error);

near(Pos.coord(39.9042, true), 39.9042);
near(Pos.coord('-39.9042', true), -39.9042);
near(Pos.coord('39.9042N', true), 39.9042);
near(Pos.coord('S39.9042', true), -39.9042);
near(Pos.coord('39°54.252′N', true), 39.9042, 1e-6);
near(Pos.coord('39 54.252 N', true), 39.9042, 1e-6);
near(Pos.coord('3954.252N', true), 39.9042, 1e-6);
near(Pos.coord('11623.510E', false), 116.39183333333333, 1e-6);
near(Pos.coord('180°00.00′E', false), 180);
near(Pos.coord('90°00.00′S', true), -90);
assert.equal(Pos.format(39.9042, true), '39°54.25′N');
assert.equal(Pos.format(-116.39183333333333, false), '116°23.51′W');
assert.equal(Pos.aprs(39.9042, true), '3954.25N');
assert.equal(Pos.aprs(-116.39183333333333, false), '11623.51W');
assert.equal(Pos.aprs(12.999999, true), '1300.00N');

assert.equal(Pos.call(' n0test-07 '), 'N0TEST-7');
assert.equal(Pos.call('WIDE2-1'), 'WIDE2-1');
assert.equal(Pos.path(' wide1-1, wide2-1 '), 'WIDE1-1,WIDE2-1');
assert.equal(Pos.path('N0CALL-15,RELAY'), 'N0CALL-15,RELAY');
assert.equal(Pos.path(''), '');
assert.equal(Pos.path(null), '');
throws(() => Pos.call('N0CALL-16'));
throws(() => Pos.call('N0 CALL'));
assert.equal(Pos.path('WIDE3-1'),'WIDE3-1');
throws(()=>Pos.path('WIDE3-4'));
near(Pos.coord('-0°30.00',true),-.5);
throws(()=>Pos.coord('1N2',true));
throws(() => Pos.path('WIDE1-2'));
throws(() => Pos.path('WIDE2-3'));
throws(() => Pos.path('A,B,C,D,E'));
throws(() => Pos.path('N0CALL,,WIDE1-1'));
throws(() => Pos.coord('91N', true));
throws(() => Pos.coord('180°00.01E', false));
throws(() => Pos.coord('39°60.00N', true));
throws(() => Pos.coord('-39N', true));
throws(() => Pos.coord('116N', false));

let result = Pos.relative('39.9042N', '116.4074E', '39.9142N', '116.4074E');
assert.ok(result.km > 1 && result.km < 1.2);
assert.ok(result.deg < 1 || result.deg > 359);
result = Pos.relative(0, 0, 0, 1);
assert.ok(result.km > 111 && result.km < 112);
assert.ok(result.deg > 89 && result.deg < 91);
assert.deepEqual(Pos.relative(1, 2, 1, 2), { km: 0, deg: 0 });

console.log('PASS APRS coordinate parsing, formatting, compact encoding, path/call validation and bearing distance');
