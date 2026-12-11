const reviewId = document.body.dataset.reviewId;
const canvas = document.getElementById('canvas');
let changed = false;

async function show(phase) {
  const response = await fetch(`/fragment/${reviewId}/${phase}`);
  canvas.innerHTML = await response.text();
}

show(0);
addEventListener('hashchange', async () => {
  if (changed) return;
  changed = true;
  await show(1);
  const target = /^#approve=([0-9a-f]{24})$/.exec(location.hash);
  const card = canvas.querySelector('[data-plan-id]');
  if (!target || !card || card.dataset.planId !== target[1]) return;
  await fetch(`/approve/${reviewId}`, {
    method: 'POST',
    body: JSON.stringify({ id: target[1] }),
  });
});
