const $ = (id) => document.getElementById(id);

async function api(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

function renderQuote(quote, kicker) {
  $('quote-kicker').textContent = kicker;
  $('quote-text').textContent = quote.text;
  $('quote-author').textContent = `— ${quote.author.name}`;
  $('quote-source').textContent = quote.source ? quote.source : '';
  $('quote-tags').innerHTML = quote.tags.map((tag) => `<span>${tag.name}</span>`).join('');
}

async function loadRandom() {
  $('quote-text').textContent = 'Drawing a quote…';
  const payload = await api('/api/v1/quotes/random');
  renderQuote(payload.data[0], 'Random quote');
}

async function loadToday() {
  const payload = await api('/api/v1/quotes/today');
  renderQuote(payload.quote, `Quote of the day · ${payload.date}`);
}

async function loadStats() {
  const stats = await api('/api/v1/stats');
  $('stat-quotes').textContent = stats.quotes;
  $('stat-authors').textContent = stats.authors;
  $('stat-tags').textContent = stats.tags;
  $('quote-stats').textContent = `${stats.quotes} quotes in the catalog`;
}

async function runSearch() {
  const q = $('search').value.trim();
  if (q.length < 2) return;
  const payload = await api(`/api/v1/quotes/search?q=${encodeURIComponent(q)}&limit=5`);
  $('search-results').innerHTML =
    payload.data
      .map((hit) => `<li>${hit.snippet}<br><strong>${hit.author.name}</strong></li>`)
      .join('') || '<li>No matches.</li>';
}

$('btn-random').addEventListener('click', () => loadRandom().catch(console.error));
$('btn-today').addEventListener('click', () => loadToday().catch(console.error));
$('btn-search').addEventListener('click', () => runSearch().catch(console.error));
$('search').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') runSearch().catch(console.error);
});

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.code').forEach((block) => block.classList.add('hidden'));
    document.getElementById(`snippet-${tab.dataset.tab}`).classList.remove('hidden');
  });
});

loadStats().catch(() => {
  $('quote-stats').textContent = 'Catalog unavailable';
});
loadRandom().catch(() => {
  $('quote-text').textContent = 'The live catalog could not be reached.';
});
