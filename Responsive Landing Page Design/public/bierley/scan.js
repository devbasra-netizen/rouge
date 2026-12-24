// Reads barcodes from the camera. Pictures stay on the phone: only the number is used.
import { goodBarcode } from './rules.js?v=e3fcd1b440';

const here = p => new URL(p, import.meta.url).href;
let making;
// Android phones can read barcodes by themselves. iPhones and most laptops use the reader in the barcode folder.
async function makeReader() {
  if ('BarcodeDetector' in globalThis) try {
    const can = await BarcodeDetector.getSupportedFormats(), formats = ['ean_13', 'ean_8', 'upc_a'].filter(f => can.includes(f));
    if (formats.includes('ean_13')) { const d = new BarcodeDetector({ formats }); await d.detect(new OffscreenCanvas(16, 16).getContext('2d').getImageData(0, 0, 16, 16)); return async c => (await d.detect(c)).map(x => x.rawValue); }
  } catch { /* use the other reader */ }
  const { prepareZXingModule, readBarcodes } = await import('./barcode/reader/index.js');
  await prepareZXingModule({ overrides: { locateFile: f => f.endsWith('.wasm') ? here('barcode/zxing_reader.wasm') : f }, fireImmediately: true });
  return async c => (await readBarcodes(c.getContext('2d').getImageData(0, 0, c.width, c.height), { formats: ['EAN13', 'EAN8', 'UPCA'], tryHarder: true, maxNumberOfSymbols: 1 })).map(x => x.text);
}

// Starts the camera in `video` and calls `found` once with a barcode. Returns what's needed to stop it or use the light.
// `skip` is the item just dealt with. It's ignored until it has been taken away, so it can't be counted twice.
export async function startCamera(video, found, skip) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the camera here. Type the number instead.');
  let stream, live = true, last = null, away = 0, timer;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); }
  catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your browser settings, or type the number instead.' : 'No camera found. Type the number instead.'); }
  const stop = () => { live = false; clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  if (!video.isConnected) { stop(); return { stop }; } // closed while the phone was asking
  video.srcObject = stream; await video.play().catch(() => {});
  let read; try { read = await (making ??= makeReader()); } catch (e) { making = null; stop(); throw new Error('The barcode reader didn’t load. Check your signal, or type the number instead.'); }
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  async function look() {
    if (!live) return;
    if (!video.isConnected) return stop();
    const W = video.videoWidth, H = video.videoHeight;
    if (W && video.readyState >= 2) {
      const w = Math.min(W, 960), s = w / W; canvas.width = w; canvas.height = Math.round(H * s); ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      let code = goodBarcode((await read(canvas).catch(() => []))[0]);
      if (skip) { away = code === skip ? 0 : away + 1; if (away > 7) skip = null; if (code === skip) code = null; }
      // The same number twice in a row, so a blurred frame can't give the wrong product.
      if (live && code && code === last) { stop(); navigator.vibrate?.(60); return found(code); }
      if (code) last = code;
    }
    timer = setTimeout(look, 120);
  }
  look();
  const track = stream.getVideoTracks()[0], torch = track.getCapabilities?.().torch; let on = false;
  return { stop, light: torch ? () => track.applyConstraints({ advanced: [{ torch: on = !on }] }).catch(() => {}) : null };
}
