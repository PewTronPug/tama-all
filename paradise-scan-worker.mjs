import init, {BrowserCore} from './pkg/pocketpet_wasm.js?build=pix-care-double-litter-v57';

self.onmessage = async ({data}) => {
  let scanner;
  try {
    await init({module_or_path:new URL('./pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51',import.meta.url)});
    scanner = new BrowserCore();
    if (!scanner.keyscan_start(data)) {
      self.postMessage({type:'unsupported'});
      return;
    }
    let result = -1;
    let nextUpdate = performance.now() + 200;
    while (result === -1) {
      result = scanner.keyscan_step(65536);
      const now = performance.now();
      if (result === -1 && now >= nextUpdate) {
        self.postMessage({type:'progress',value:scanner.keyscan_progress()});
        nextUpdate = now + 200;
      }
    }
    self.postMessage({type:'done',result});
  } catch {
    self.postMessage({type:'fallback'});
  } finally {
    scanner?.free();
  }
};
