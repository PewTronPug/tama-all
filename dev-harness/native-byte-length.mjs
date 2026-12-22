// Native view geometry. Do not call caller properties, species or slice().
const lengthOf=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),'length').get;
export function nativeByteLength(value) {
  if (!(value instanceof Uint8Array)) return -1;
  try { return lengthOf.call(value); }
  catch { return -1; } // Reject proxy/forged wrappers, not native byte views.
}
