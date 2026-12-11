const byId = (id) => document.getElementById(id);
const status = byId('status');
const reviewId = byId('review-id');
const planId = byId('plan-id');
const ticket = byId('ticket');
const previewLink = byId('preview-link');
let pollTimer = null;
let pollDeadline = 0;

function tell(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('error', isError);
  status.setAttribute('role', isError ? 'alert' : 'status');
}

function required(input, name, preserve = false) {
  if (!input.value.trim()) {
    input.focus();
    throw new Error(`${name} is required.`);
  }
  return preserve ? input.value : input.value.trim();
}

async function api(path, body, contentType = 'application/json') {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body,
  };
  const response = await fetch(path, options);
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`The service returned HTTP ${response.status} without JSON.`);
  }
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

async function act(button, busyText, action) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  try {
    await action();
  } catch (error) {
    tell(error.message || String(error), true);
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

function updatePreview() {
  const value = reviewId.value.trim();
  if (value) {
    previewLink.href = `/page/${encodeURIComponent(value)}`;
    previewLink.removeAttribute('aria-disabled');
    previewLink.removeAttribute('tabindex');
  } else {
    previewLink.href = '#lab';
    previewLink.setAttribute('aria-disabled', 'true');
    previewLink.setAttribute('tabindex', '-1');
  }
}

async function refreshHits(announce = true) {
  const id = required(reviewId, 'Review ID');
  const data = await api(`/hits/${encodeURIComponent(id)}`);
  const hits = Array.isArray(data.hits) ? data.hits : [];
  byId('hits-output').textContent = hits.length ? hits.join('\n') : 'No observations yet.';
  byId('hit-count').textContent = `${hits.length} observation${hits.length === 1 ? '' : 's'}`;
  if (data.ticket) {
    ticket.value = data.ticket;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    tell('Review stamp received. The badge plan is ready for export.');
  } else if (announce) {
    tell(`Review checked: ${hits.length} observation${hits.length === 1 ? '' : 's'} and no ticket yet.`);
  }
}

function startPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollDeadline = Date.now() + 27000;
  pollTimer = setInterval(async () => {
    if (Date.now() > pollDeadline) {
      clearInterval(pollTimer);
      pollTimer = null;
      tell('Automatic checks ended. Use Refresh review to check again.');
      return;
    }
    try {
      await refreshHits(false);
    } catch (error) {
      clearInterval(pollTimer);
      pollTimer = null;
      tell(error.message || String(error), true);
    }
  }, 1400);
}

byId('plan-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const button = event.submitter;
  act(button, 'Registering…', async () => {
    const raw = required(byId('plan-json'), 'Plan JSON', true);
    try { JSON.parse(raw); } catch { throw new Error('Plan JSON is not valid JSON.'); }
    const data = await api('/plans', raw);
    planId.value = data.id;
    tell(`Badge plan registered: ${data.id}`);
  });
});

byId('create-review').addEventListener('click', (event) => act(event.currentTarget, 'Creating…', async () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  const data = await api('/reviews', '{}');
  reviewId.value = data.id;
  ticket.value = '';
  byId('hits-output').textContent = 'No observations yet.';
  byId('hit-count').textContent = '0 observations';
  updatePreview();
  tell(`Badge review created: ${data.id}`);
}));

byId('retouch-plan').addEventListener('click', (event) => act(event.currentTarget, 'Retouching…', async () => {
  const id = required(planId, 'Plan ID');
  const node = required(byId('retouch-node'), 'Node ID');
  const raw = required(byId('retouch-changes'), 'Changes JSON', true);
  let changes;
  try { changes = JSON.parse(raw); } catch { throw new Error('Changes JSON is not valid JSON.'); }
  await api(`/retouch/${encodeURIComponent(id)}`, JSON.stringify({ node, changes }));
  tell(`Badge node ${node} retouched. The plan is ready for export.`);
}));

for (const [buttonId, inputId, phase] of [
  ['send-zero', 'fragment-zero', 0],
  ['send-one', 'fragment-one', 1],
]) {
  byId(buttonId).addEventListener('click', (event) => act(event.currentTarget, 'Submitting…', async () => {
    const id = required(reviewId, 'Review ID');
    const html = required(byId(inputId), `${phase === 0 ? 'First' : 'Second'} fragment`, true);
    await api(`/fragment/${encodeURIComponent(id)}/${phase}`, html, 'text/plain; charset=utf-8');
    tell(`${phase === 0 ? 'First' : 'Second'} fragment submitted. This slot is now fixed for the review.`);
  }));
}

byId('launch-review').addEventListener('click', (event) => act(event.currentTarget, 'Launching…', async () => {
  const id = required(reviewId, 'Review ID');
  await api(`/launch/${encodeURIComponent(id)}`, '{}');
  tell('Academy reviewer launched. Observations and a stamp will appear below when available.');
  startPolling();
}));

byId('refresh-hits').addEventListener('click', (event) => act(event.currentTarget, 'Checking…', () => refreshHits()));

byId('execute-plan').addEventListener('click', (event) => act(event.currentTarget, 'Executing…', async () => {
  const id = required(planId, 'Plan ID');
  const approval = required(ticket, 'Reviewer ticket');
  const data = await api('/execute', JSON.stringify({ id, ticket: approval }));
  byId('export-output').textContent = data.output || '(The export was empty.)';
  tell('Badge plan executed. The printed export is shown below.');
}));

reviewId.addEventListener('input', updatePreview);
updatePreview();
