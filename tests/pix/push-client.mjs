// GitHub Pages is static: only browser-local care alerts are available.
export async function preparePush() { return null; }
export async function enablePush() { return false; }
export async function schedulePush() { return false; }
export async function cancelPush() {}
export async function sendTestPush() { throw Error('Closed-app push is not available on GitHub Pages'); }
export function hasPushSubscription() { return false; }
