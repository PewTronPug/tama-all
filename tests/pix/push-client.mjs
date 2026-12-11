// GitHub Pages is static: only browser-local care alerts are available.
export async function preparePush() { return null; }
export async function enablePush() { return false; }
export async function schedulePush() { return false; }
export async function cancelPush() {}
