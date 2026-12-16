import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAttendanceHours } from './attendanceHoursFormat.js';

test('attendance hours display one decimal without changing stored values', () => {
  for (const [input, expected] of [[0, '0,0'], [0.5, '0,5'], ['0.50', '0,5'], [1, '1,0'], [6.5, '6,5'], [null, '0,0']]) {
    assert.equal(formatAttendanceHours(input), expected);
  }
});
