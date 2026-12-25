/* Opt-in desktop speech recognition. Samples and transcripts never leave this device. */
(() => {
  const rate = 16000, length = rate * 5, overlap = rate;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || !window.Worker || !navigator.mediaDevices?.getUserMedia) return;

  window.AxiomLocalBibleListener = {
    start({ status, transcript, error }) {
      const worker = new Worker(new URL('vendor/bible-listener.js', document.baseURI), { type: 'module' });
      let stopped = false, busy = false, stream, audio, source, processor, silence;
      let samples = new Float32Array(length), size = 0, peak = 0, phase = 0, total = 0, count = 0;
      let pending, loadTimer;
      const request = clip => {
        if (!busy) {
          busy = true;
          worker.postMessage({ type: 'audio', samples: clip }, [clip.buffer]);
        } else pending = clip; // bounded: retain only the latest window
      };
      const stop = () => {
        if (stopped) return;
        stopped = true;
        worker.terminate();
        clearTimeout(loadTimer);
        pending = null;
        if (processor) { processor.onaudioprocess = null; processor.disconnect(); }
        source?.disconnect();
        silence?.disconnect();
        stream?.getTracks().forEach(track => track.stop());
        if (audio && audio.state !== 'closed') audio.close().catch(() => {});
      };
      const fail = message => { if (!stopped) { stop(); error(message); } };
      const accept = value => {
        samples[size++] = value;
        peak = Math.max(peak, Math.abs(value));
        if (size < length) return;
        if (peak >= 0.005) request(samples.slice());
        samples.copyWithin(0, length - overlap);
        size = overlap;
        peak = 0;
      };
      const listen = async () => {
        try {
          status('Connecting to microphone…');
          const mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
          if (stopped) { mic.getTracks().forEach(track => track.stop()); return; }
          stream = mic;
          audio = new Audio();
          source = audio.createMediaStreamSource(stream);
          processor = audio.createScriptProcessor(4096, 1, 1);
          silence = audio.createGain();
          silence.gain.value = 0;
          processor.onaudioprocess = event => {
            if (stopped) return;
            for (const value of event.inputBuffer.getChannelData(0)) {
              // Box-filter downsampling from the actual hardware sample rate.
              total += value; count++; phase += rate;
              if (phase >= audio.sampleRate) { phase -= audio.sampleRate; accept(total / count); total = 0; count = 0; }
            }
          };
          source.connect(processor).connect(silence).connect(audio.destination);
          await audio.resume();
          if (!stopped) status('Listening on this device');
        } catch (cause) {
          fail(cause.name === 'NotAllowedError' ? 'Microphone access was denied. Allow Axiom to use it in system settings.' : 'Could not access the microphone. Check your system input settings.');
        }
      };
      worker.onmessage = ({ data }) => {
        if (stopped) return;
        if (data.type === 'loading') status('Preparing offline speech model… ' + data.percent + '%');
        if (data.type === 'ready') { clearTimeout(loadTimer); listen(); }
        if (data.type === 'error') fail('Offline speech could not start. Check your internet connection for the first download, or search by verse.');
        if (data.type === 'result') {
          busy = false;
          if (data.text) transcript(data.text);
          if (pending) { const clip = pending; pending = null; request(clip); }
        }
      };
      worker.onerror = () => fail('Offline speech could not load. Check your internet connection, or search by verse.');
      loadTimer = setTimeout(() => fail('The speech model took too long to load. Check your connection and try again.'), 120000);
      status('Preparing offline speech model…');
      worker.postMessage({ type: 'load' });
      return { abort: stop };
    },
  };
})();
