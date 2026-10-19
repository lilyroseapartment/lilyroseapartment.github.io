// Track my case: look up a complaint by case ID + phone number, read updates and reply.
const CLOSED = ['Resolved', 'Noted', 'Not Applicable'];
const trackForm = $('#track-form');
const replyForm = $('#reply-form');
const params = new URLSearchParams(location.search);
let current = null; // { caseId, phone } of the case on screen, needed to reply

if (params.get('id')) {
  trackForm.elements.caseId.value = params.get('id');
  trackForm.elements.phone.focus();
}
$('#reply-max').textContent = CFG.REPLY_MAX;
$('#reply').maxLength = CFG.REPLY_MAX;
$('#reply').addEventListener('input', e => { $('#reply-count').textContent = e.target.value.length; });

trackForm.addEventListener('submit', async e => {
  e.preventDefault();
  const caseId = trackForm.elements.caseId.value.trim().toUpperCase();
  const phone = trackForm.elements.phone.value.trim();
  const err = $('#track-error');
  err.hidden = true;
  if (!caseId || phone.replace(/\D/g, '').length < 8) {
    err.textContent = 'Please enter your case ID and phone number.';
    err.hidden = false;
    return;
  }

  const btn = $('#track-btn');
  btn.disabled = true;
  btn.textContent = 'Checking…';
  try {
    const { case: c } = await api({ action: 'track', caseId, phone, deviceId: deviceId() });
    current = { caseId, phone };
    render(c);
    $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (ex) {
    current = null;
    $('#result').hidden = true;
    err.textContent = ex.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Check status';
  }
});

replyForm.addEventListener('submit', async e => {
  e.preventDefault();
  const box = $('#reply');
  const message = box.value.trim();
  const err = $('#reply-error');
  err.hidden = true;
  if (!current) return;
  if (message.length < 2) {
    err.textContent = 'Please type your message.';
    err.hidden = false;
    return;
  }

  const btn = $('#reply-btn');
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const { case: c } = await api({ action: 'reply', ...current, message, deviceId: deviceId() });
    box.value = '';
    $('#reply-count').textContent = '0';
    render(c);
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send reply';
  }
});

function render(c) {
  const closed = CLOSED.includes(c.status);
  $('#r-id').textContent = c.caseId;
  const badge = $('#r-status');
  badge.textContent = c.status;
  badge.className = 'badge badge-' + c.status.toLowerCase().replace(/\s+/g, '-');

  // Cases closed straight from New (e.g. Noted) skip the "In progress" step.
  const steps = [['Received', c.submittedAt, true]];
  if (!closed || c.inProgressAt) steps.push(['In progress', c.inProgressAt, c.status !== 'New']);
  steps.push([closed ? c.status : 'Resolved', c.resolvedAt, closed]);
  const ol = $('#r-timeline');
  ol.replaceChildren();
  steps.forEach(([label, when, done]) => {
    const li = document.createElement('li');
    li.className = done ? 'done' : '';
    const t = document.createElement('strong');
    t.textContent = label;
    const d = document.createElement('span');
    d.textContent = when || (done ? '' : 'Pending');
    li.append(t, d);
    ol.append(li);
  });

  $('#r-category').textContent = c.category || '–';
  $('#r-location').textContent = c.location || '–';
  $('#r-duration').textContent = c.duration;
  $('#r-duration-row').hidden = !c.duration;

  renderThread(c.updates || []);
  replyForm.hidden = !c.canReply;
  $('#reply-locked').hidden = c.canReply;
  $('#reply-until').hidden = !c.replyUntil;
  $('#reply-until').textContent = c.replyUntil ? `This case is closed. You can still reply until ${c.replyUntil}.` : '';
  $('#result').hidden = false;
}

function renderThread(updates) {
  const ol = $('#r-thread');
  ol.replaceChildren();
  $('#r-thread-empty').hidden = updates.some(u => u.from !== 'system');
  updates.forEach(u => {
    const li = document.createElement('li');
    li.className = 'msg msg-' + u.from;
    if (u.from === 'system') {
      li.textContent = `${u.message} · ${u.at}`;
    } else {
      const head = document.createElement('div');
      head.className = 'msg-head';
      const who = document.createElement('strong');
      who.textContent = u.from === 'resident' ? 'You' : 'Management Office';
      const when = document.createElement('span');
      when.textContent = u.at;
      head.append(who, when);
      const body = document.createElement('p');
      body.textContent = u.message;
      li.append(head, body);
    }
    ol.append(li);
  });
}
