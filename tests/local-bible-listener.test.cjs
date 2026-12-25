const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../web/local-bible-listener.js'), 'utf8');

test('local Bible listener loads the model before accessing the mic; audio goes only to its worker and stop releases the mic', async () => {
  const trace = [];
  const processor = { connect: node => node, disconnect() {}, onaudioprocess: null };
  const sourceNode = { connect: node => node, disconnect() {} };
  const gain = { gain: { value: 1 }, connect: node => node, disconnect() {} };
  class Worker {
    constructor(url, options) {
      assert.equal(url.href, 'presenter://app/vendor/bible-listener.js');
      assert.equal(options.type, 'module');
      trace.push('worker');
      worker = this;
    }
    postMessage(data, transfer) {
      trace.push(data.type);
      if (data.type === 'audio') {
        assert.equal(data.samples.length, 80000);
        assert.equal(transfer[0], data.samples.buffer);
      }
    }
    terminate() { trace.push('terminate'); }
    emit(data) { this.onmessage({ data }); }
  }
  class AudioContext {
    constructor() { this.sampleRate = 48000; this.destination = {}; }
    createMediaStreamSource() { return sourceNode; }
    createScriptProcessor() { return processor; }
    createGain() { return gain; }
    async resume() {}
    async close() { trace.push('close'); }
  }
  let worker;
  const window = { Worker, AudioContext };
  const navigator = { mediaDevices: { async getUserMedia(options) {
    assert.equal(options.video, false);
    trace.push('mic');
    return { getTracks: () => [{ stop() { trace.push('stop'); } }] };
  } } };
  vm.runInNewContext(source, { window, navigator, Worker, URL, setTimeout, clearTimeout, document: { baseURI: 'presenter://app/' } });
  const listener = window.AxiomLocalBibleListener.start({ status() {}, transcript: text => trace.push(text), error: assert.fail });
  try {
    assert.deepEqual(trace, ['worker', 'load']);
    worker.emit({ type: 'ready' });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(gain.gain.value, 0);
    processor.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(240000).fill(0.4) } });
    worker.emit({ type: 'result', text: 'John chapter three verse sixteen' });
    listener.abort();
    worker.emit({ type: 'result', text: 'Ignored' });
    assert.deepEqual(trace, ['worker', 'load', 'mic', 'audio', 'John chapter three verse sixteen', 'terminate', 'stop', 'close']);
  } finally { listener.abort(); }
});

test('the desktop package includes its local speech worker and CPU runtime', () => {
  for (const file of ['local-bible-listener.js', 'vendor/bible-listener.js', 'vendor/bible-speech/ort-wasm-simd-threaded.mjs', 'vendor/bible-speech/ort-wasm-simd-threaded.wasm']) {
    assert.ok(fs.existsSync(path.join(__dirname, '../desktop/app', file)), file);
  }
});
