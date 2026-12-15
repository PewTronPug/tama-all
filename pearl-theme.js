/* Shared presentation only. Reads the same theme preference in standalone and embedded views. */
(() => {
  const allowed = {ocean:'#ddebf7',iris:'#e8dff6',lagoon:'#d7eee9',lime:'#e8efcc'};
  function apply() {
    let tint = 'ocean';
    try { const saved=localStorage.getItem('tama-all-pearl-accent'); if (Object.hasOwn(allowed,saved)) tint=saved; } catch {}
    document.body.dataset.pearlTint=tint;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',allowed[tint]);
  }
  addEventListener('storage', e=>{if(e.key==='tama-all-pearl-accent')apply()});
  addEventListener('pageshow',apply);
  apply();
})();
