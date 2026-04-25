const refreshBtn = document.getElementById('refreshBtn');
const newUploadsEl = document.getElementById('newUploads');
const latestUploadsEl = document.getElementById('latestUploads');
const lastSyncEl = document.getElementById('lastSync');
const knownTotalEl = document.getElementById('knownTotal');
const warningEl = document.getElementById('warning');
const profileLinkEl = document.getElementById('profileLink');

function formatDate(value) {
  if (!value) return 'date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function card(track) {
  const image = track.image || 'https://a-v2.sndcdn.com/assets/images/sc-icons/favicon-2cadd14bdb.ico';
  return `
    <article class="card">
      <img src="${image}" alt="${track.title} artwork" loading="lazy" />
      <h3>${track.title}</h3>
      <p>${formatDate(track.publishedAt)}</p>
      <p><a href="${track.url}" target="_blank" rel="noreferrer">Open track</a></p>
    </article>
  `;
}

function renderList(container, tracks, emptyMessage) {
  if (!tracks.length) {
    container.innerHTML = `<article class="card"><p>${emptyMessage}</p></article>`;
    return;
  }

  container.innerHTML = tracks.map(card).join('');
}

async function sync() {
  refreshBtn.disabled = true;
  refreshBtn.textContent = 'Refreshing...';

  try {
    const res = await fetch('/api/uploads');
    const data = await res.json();

    if (data.profileUrl) profileLinkEl.href = data.profileUrl;

    lastSyncEl.textContent = data.lastSyncAt
      ? `Last sync: ${formatDate(data.lastSyncAt)}`
      : 'No successful sync yet';

    knownTotalEl.textContent = `${data.totalKnownUploads || 0} tracked upload(s)`;

    renderList(newUploadsEl, data.newUploads || [], 'No new uploads since the last check.');
    renderList(latestUploadsEl, data.latestUploads || [], 'No uploads available yet.');

    if (data.warning) {
      warningEl.hidden = false;
      warningEl.textContent = data.warning;
    } else {
      warningEl.hidden = true;
      warningEl.textContent = '';
    }
  } catch (error) {
    warningEl.hidden = false;
    warningEl.textContent = `Request failed: ${error.message}`;
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = 'Refresh';
  }
}

refreshBtn.addEventListener('click', sync);
sync();
setInterval(sync, 5 * 60 * 1000);
