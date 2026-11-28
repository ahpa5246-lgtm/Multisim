import assert from 'node:assert/strict';
import test from 'node:test';
import { compareNumericCsv, validateSuite } from './suite.mjs';

const reference = { columns: ['time_s', 'response'], rows: [[0, 0], [1, 0.5]], tolerance: 1e-12 };

test('requires an observable assertion in every acceptance case', () => {
  assert.throws(() => validateSuite({ id: 'example', cases: [{ name: 'Click only', steps: [
    { action: 'click', selector: '#run' },
  ] }] }), /observable result/);
});

test('numeric checks reject missing, wrong, nonfinite, or extra samples', () => {
  assert.equal(compareNumericCsv('time_s,response\n0,0\n1,0.5000000000001', reference), true);
  for (const csv of [
    'time_s,response\n0,0\n1,0.6', 'time_s,response\n0,0\n1,NaN',
    'time_s,response\n0,0', 'time_s,response\n0,0\n1,0.5\n2,1',
    'time_s,response\n0,\n1,0.5', 'wrong,response\n0,0\n1,0.5',
  ]) assert.equal(compareNumericCsv(csv, reference), false, csv);
});
