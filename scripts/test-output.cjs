'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { Runner } = require('../src/main/runner.cjs');

if (process.env.ORBIT_OUTPUT_FIXTURE === '1') {
  const limit = Number(process.env.ORBIT_MAX_OUTPUT) || 2 * 1024 * 1024;
  process.stdin.once('data', (data) => {
    if (data.toString() === 'overflow') {
      process.stdout.write('ok' + ' '.repeat(limit - 2) + 'extra');
      return;
    }
    const bytes = Buffer.from('中');
    process.stdout.write(bytes.subarray(0, 1));
    setTimeout(() => process.stdout.write(bytes.subarray(1)), 50);
  });
} else {
  const workspace = { isOpen: true, root: __dirname, resolve: (file) => path.resolve(file) };
  const runner = new Runner({ workspace, settings: {} });
  runner.build = async () => ({
    success: true, executable: process.execPath, language: 'javascript',
  });
  // Reuse this script as the fixture without invoking a compiler.
  process.env.ORBIT_OUTPUT_FIXTURE = '1';
  // 用小上限跑超限用例，避免每次测试都写 2 MB 数据。
  process.env.ORBIT_MAX_OUTPUT = '8192';
  runner.runTests(__filename, { cases: [
    { input: 'split', expected: '中' },
    { input: 'overflow', expected: 'ok' },
  ] }).then(({ results }) => {
    assert.deepEqual(results.map(r => r.status), ['passed', 'output-limit']);
    console.log('Output regression tests passed');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
