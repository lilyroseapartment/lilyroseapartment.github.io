// Shared by every page: branding, API calls and small helpers.
const CFG = window.APP_CONFIG;
const DEMO = !CFG.API_URL;

const $ = (sel, root = document) => root.querySelector(sel);

function deviceId() {
  try {
    let id = localStorage.getItem('helpdesk-device');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      localStorage.setItem('helpdesk-device', id);
    }
    return id;
  } catch (e) {
    return '';
  }
}

async function api(payload) {
  if (DEMO) return demoApi(payload);
  let res;
  try {
    res = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(payload) });
  } catch (e) {
    throw new Error('Could not reach the server. Please check your internet connection and try again.');
  }
  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error('The server returned an unexpected response. Please try again later.');
  }
  if (!data.ok) throw new Error(data.error || 'Request failed. Please try again.');
  return data;
}

// Demo mode: lets you preview the pages before the backend is connected.
async function demoApi(p) {
  await new Promise(r => setTimeout(r, p.action === 'upload' ? 900 : 700));
  const year = new Date().getFullYear();
  if (p.action === 'submit') return { ok: true, caseId: `APT-${year}-0001`, uploadToken: 'demo' };
  if (p.action === 'upload') return { ok: true };
  if (p.action === 'track') return { ok: true, case: demoCase(p.caseId) };
  if (p.action === 'reply') {
    const c = demoCase(p.caseId);
    c.updates.push({ at: 'Just now', from: 'resident', message: p.message });
    return { ok: true, case: c };
  }
}

// Committee preview links end in ?preview=1. Remembered for this browser tab so it survives page changes.
function isPreview() {
  try {
    if (new URLSearchParams(location.search).get('preview') === '1') sessionStorage.setItem('preview', '1');
    return sessionStorage.getItem('preview') === '1';
  } catch (e) {
    return new URLSearchParams(location.search).get('preview') === '1';
  }
}

let demoState;
function demoCase(caseId) {
  const y = new Date().getFullYear();
  demoState = demoState || {
    caseId: caseId.toUpperCase(), status: 'In Progress', category: 'Water Leakage & Plumbing',
    location: 'Block A, unit A-2-05 ceiling', submittedAt: `2 Jan ${y}, 9:14 AM`,
    inProgressAt: `2 Jan ${y}, 2:30 PM`, resolvedAt: '', duration: '',
    canReply: true, replyUntil: '',
    updates: [
      { at: `2 Jan ${y}, 2:30 PM`, from: 'system', message: 'Status changed to In Progress' },
      { at: `2 Jan ${y}, 2:31 PM`, from: 'office', message: 'We inspected the ceiling. The leak is from the unit above (A-3-05). Form 28 has been issued to the owner. Waiting for the owner to respond.' },
      { at: `5 Jan ${y}, 10:02 AM`, from: 'resident', message: 'Hi, any update? The ceiling is still dripping when it rains.' },
      { at: `5 Jan ${y}, 11:40 AM`, from: 'office', message: 'The owner has appointed a contractor. We are waiting for their quotation and will update you again.' },
    ],
  };
  return demoState;
}

function applyBranding() {
  document.querySelectorAll('[data-building]').forEach(el => { el.textContent = CFG.BUILDING_NAME; });
  document.querySelectorAll('[data-portal]').forEach(el => { el.textContent = CFG.PORTAL_NAME; });
  document.querySelectorAll('[data-tagline]').forEach(el => { el.textContent = CFG.TAGLINE; });
  const initials = CFG.BUILDING_NAME.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  document.querySelectorAll('[data-initials]').forEach(el => { el.textContent = initials; });
  const contact = $('[data-contact]');
  if (contact) {
    contact.textContent = CFG.CONTACT_LINE;
    contact.hidden = !CFG.CONTACT_LINE;
  }
  document.title = document.title.replace('Lily Rose Apartment', CFG.BUILDING_NAME);
  $('#year').textContent = new Date().getFullYear();
  if (DEMO) $('#demo-banner').hidden = false;
}

function fillSelect(select, options) {
  options.forEach(o => select.add(new Option(o, o)));
}

document.addEventListener('DOMContentLoaded', applyBranding);
