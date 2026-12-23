const filters = document.querySelector('.filters');
const search = document.querySelector('#search');
const onlyGaps = document.querySelector('#only-gaps');
const result = document.querySelector('#filter-result');
const types = [...document.querySelectorAll('details[data-type]')].map((element) => ({
  element,
  rows: [...element.querySelectorAll('tr[data-text]')],
}));

let current = '';

function readState() {
  const hash = location.hash.slice(1);
  if (hash && !hash.includes('=')) {
    current = decodeURIComponent(hash);
    return;
  }
  const state = new URLSearchParams(hash);
  search.value = state.get('q') ?? '';
  onlyGaps.checked = state.get('gaps') === '1';
  current = state.get('at') ?? '';
}

function writeState() {
  const state = new URLSearchParams();
  if (search.value) {
    state.set('q', search.value);
  }
  if (onlyGaps.checked) {
    state.set('gaps', '1');
  }
  if (current) {
    state.set('at', current);
  }
  history.replaceState(null, '', `#${state}`);
}

function applyFilter() {
  const text = search.value.trim().toLowerCase();
  const isFiltered = text !== '' || onlyGaps.checked;
  let count = 0;
  for (const { element, rows } of types) {
    let shown = 0;
    for (const row of rows) {
      const isShown = row.dataset.text.includes(text) && (!onlyGaps.checked || 'gaps' in row.dataset);
      row.hidden = !isShown;
      shown += isShown ? 1 : 0;
    }
    element.hidden = shown === 0;
    element.open = isFiltered && shown > 0;
    count += shown;
  }
  result.textContent = isFiltered ? `${count} ${count === 1 ? 'entry' : 'entries'} found` : '';
}

function showCurrent() {
  document.querySelector('.is-current')?.classList.remove('is-current');
  const target = current && document.getElementById(current);
  if (!target) {
    return;
  }
  if (target.hidden) {
    search.value = '';
    onlyGaps.checked = false;
    applyFilter();
  }
  for (let parent = target.closest('details'); parent; parent = parent.parentElement.closest('details')) {
    parent.open = true;
  }
  target.classList.add('is-current');
  target.scrollIntoView({ block: 'start' });
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (link) {
    event.preventDefault();
    current = decodeURIComponent(link.getAttribute('href').slice(1));
    showCurrent();
    writeState();
  }
});

for (const input of [search, onlyGaps]) {
  input.addEventListener('input', () => {
    current = '';
    applyFilter();
    writeState();
  });
}

window.addEventListener('hashchange', () => {
  readState();
  applyFilter();
  showCurrent();
});

filters.hidden = false;
readState();
applyFilter();
showCurrent();
