export const CARE_REASONS = Object.freeze({
  hungry: 'Hungry — needs food',
  bored: 'Bored — wants to play',
  sick: 'Sick — needs medicine',
  dirty: 'Needs cleaning',
  sleepy: 'Sleepy — turn off the lights',
  attention: 'Calling for attention',
});

export function formatCareAlert(deviceId, deviceName, reason) {
  if (!deviceId || !Object.hasOwn(CARE_REASONS, reason)) return null;
  return { deviceId, deviceName: deviceName || deviceId, reason,
    need: CARE_REASONS[reason], key: `${deviceId}:${reason}` };
}

export function careNotificationTag(alert) {
  return `care-${encodeURIComponent(alert.deviceId)}-${alert.reason}`;
}

export function newCareAlerts(signals, names, lastSent, now, cooldownMs = 15 * 60_000) {
  const result = [];
  for (const [deviceId, reasons] of signals) {
    for (const reason of new Set(reasons)) {
      const alert = formatCareAlert(deviceId, names.get(deviceId), reason);
      if (!alert || now - (lastSent.get(alert.key) ?? -Infinity) < cooldownMs) continue;
      lastSent.set(alert.key, now);
      result.push(alert);
    }
  }
  return result;
}
