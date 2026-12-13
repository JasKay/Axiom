import { env, pipeline } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./bible-speech/', import.meta.url).href;

// Immutable Apache-2.0 model weights: https://huggingface.co/onnx-community/whisper-tiny.en
const model = 'onnx-community/whisper-tiny.en';
const revision = '794207fec2761281fe63a23a94b7e9f53a4efbc1';
env.remotePathTemplate = '{model}/resolve/' + revision + '/';
let recognizer;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      let progress = '';
      recognizer = await pipeline('automatic-speech-recognition', model, {
        revision, device: 'wasm', dtype: 'q8',
        progress_callback(event) {
          if (event.status !== 'progress' || !event.total) return;
          const key = event.file + ':' + Math.floor(event.progress / 10) * 10;
          if (key === progress) return;
          progress = key;
          self.postMessage({ type: 'loading', percent: Math.round(event.progress) });
        },
      });
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'audio' && recognizer) {
      const result = await recognizer(data.samples, { return_timestamps: false, max_new_tokens: 64 });
      self.postMessage({ type: 'result', text: result.text.trim() });
    }
  } catch (error) {
    console.error('Bible audio unavailable', error);
    self.postMessage({ type: 'error' });
  }
};
