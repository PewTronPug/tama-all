const label = Object.freeze({
  hungry:'Hungry', sleepy:'Sleepy', bored:'Bored', sick:'Sick', dirty:'Needs cleaning', attention:'Needs attention',
});
const states = new WeakMap();
function gem(reason) {
  const icon = document.createElement('img');
  icon.className = 'pearl-care-gem';
  icon.alt = '';
  icon.width = icon.height = 40;
  icon.src = new URL('./care-gems/' + reason + '.svg?v=20', import.meta.url).href;
  return icon;
}
function node(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.className = css;
  if (text) e.textContent = text;
  return e;
}
export function renderPearlCare(strip, alerts, names, tend) {
  if (!strip) return;
  const list = alerts.filter(a => Object.hasOwn(label,a.reason));
  const key = JSON.stringify(list.map(a => [a.key,a.deviceName,a.need]));
  if (states.get(strip) === key) return;
  states.set(strip,key);
  strip.hidden = list.length === 0;
  const rows = document.createDocumentFragment();
  for (const alert of list) {
    const model = alert.deviceId.split(':')[0];
    const device = names(model) || alert.deviceName;
    const box = node('div','care-alert pearl-care-alert');
    const group = node('span','pearl-care-copy');
    const title = node('strong','pearl-care-need',alert.need);
    const deviceText = node('span','pearl-care-device',device);
    if (device !== alert.deviceName) deviceText.title = alert.deviceName;
    group.append(title,deviceText);
    const button = node('button','small pearl-care-open','Open device');
    button.type = 'button';
    button.dataset.tend = alert.key;
    button.setAttribute('aria-label','Open ' + device + ': ' + alert.need);
    button.addEventListener('click',()=>void tend(alert));
    box.append(gem(alert.reason),group,button);
    rows.append(box);
  }
  strip.replaceChildren(rows);
  for (const card of document.querySelectorAll('.device[data-model], #pixTile')) {
    const model = card.dataset.model || 'pix';
    const first = list.find(a => a.deviceId.startsWith(model+':'));
    const current = card.querySelector('.care-badge');
    if (current?.dataset.care === first?.reason) continue;
    current?.remove();
    if (!first) continue;
    const badge = node('span','care-badge pearl-care-badge');
    badge.dataset.care = first.reason;
    badge.title = first.need;
    badge.append(gem(first.reason),node('span','pearl-care-badge-label',label[first.reason]));
    card.append(badge);
  }
}
