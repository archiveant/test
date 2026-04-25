import { createServer } from 'http';
import { readFile } from 'fs/promises';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = normalize(join(__filename, '..'));
const publicDir = join(__dirname, 'public');

const PORT = Number(process.env.PORT || 3000);
const SOUND_CLOUD_USER = process.env.SOUNDCLOUD_USER || 'cheefqueef';
const SOUND_CLOUD_USER_ID = process.env.SOUND_CLOUD_USER_ID || '';
const PROFILE_URL = `https://m.soundcloud.com/${SOUND_CLOUD_USER}`;

/** @type {Map<string, {title: string, url: string, image?: string, publishedAt?: string}>} */
const knownUploads = new Map();
let lastSyncAt = null;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function json(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function extractTracksFromRss(xmlText) {
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  const titleRegex = /<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/;
  const linkRegex = /<link>(.*?)<\/link>/;
  const pubDateRegex = /<pubDate>(.*?)<\/pubDate>/;
  const imageRegex = /<itunes:image href="(.*?)"\s*\/>|<media:thumbnail[^>]*url="(.*?)"/;

  const tracks = [];
  let match;
  while ((match = itemRegex.exec(xmlText)) !== null) {
    const item = match[1];
    const titleMatch = item.match(titleRegex);
    const linkMatch = item.match(linkRegex);
    if (!titleMatch || !linkMatch) continue;

    tracks.push({
      id: linkMatch[1],
      title: (titleMatch[1] || titleMatch[2] || 'Untitled').trim(),
      url: linkMatch[1].trim(),
      publishedAt: (item.match(pubDateRegex)?.[1] || '').trim(),
      image: (item.match(imageRegex)?.[1] || item.match(imageRegex)?.[2] || '').trim()
    });
  }

  return tracks;
}

function extractTracksFromMobilePage(htmlText) {
  const regex = new RegExp(`https://m\\.soundcloud\\.com/${SOUND_CLOUD_USER}/[a-zA-Z0-9-_%]+`, 'g');
  const matches = [...new Set(htmlText.match(regex) || [])];

  return matches
    .map((url) => {
      const slug = decodeURIComponent(url.split('/').pop() || 'track').replace(/-/g, ' ');
      return {
        id: url,
        title: slug,
        url,
        publishedAt: '',
        image: ''
      };
    })
    .slice(0, 20);
}

async function fetchUploads() {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (compatible; cheefqueef-tracker/1.0)'
  };

  if (SOUND_CLOUD_USER_ID) {
    const rssUrl = `https://feeds.soundcloud.com/users/soundcloud:users:${SOUND_CLOUD_USER_ID}/sounds.rss`;
    const rssRes = await fetch(rssUrl, { headers });
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const rssTracks = extractTracksFromRss(xml);
      if (rssTracks.length > 0) return rssTracks;
    }
  }

  const profileRes = await fetch(PROFILE_URL, { headers });
  if (!profileRes.ok) {
    throw new Error(`SoundCloud profile fetch failed with status ${profileRes.status}`);
  }

  const html = await profileRes.text();
  const fallbackTracks = extractTracksFromMobilePage(html);

  if (fallbackTracks.length === 0) {
    throw new Error('No tracks found while scraping SoundCloud profile page.');
  }

  return fallbackTracks;
}

function computeUpdates(tracks) {
  const newUploads = [];

  for (const track of tracks) {
    if (!knownUploads.has(track.id)) {
      newUploads.push(track);
      knownUploads.set(track.id, track);
    }
  }

  lastSyncAt = new Date().toISOString();

  return {
    artist: SOUND_CLOUD_USER,
    profileUrl: PROFILE_URL,
    lastSyncAt,
    totalKnownUploads: knownUploads.size,
    newUploads,
    latestUploads: tracks.slice(0, 12)
  };
}

async function handleUploads(req, res) {
  try {
    const tracks = await fetchUploads();
    const payload = computeUpdates(tracks);
    json(res, 200, payload);
  } catch (error) {
    json(res, 200, {
      artist: SOUND_CLOUD_USER,
      profileUrl: PROFILE_URL,
      lastSyncAt,
      totalKnownUploads: knownUploads.size,
      newUploads: [],
      latestUploads: Array.from(knownUploads.values()).slice(0, 12),
      warning: `Live SoundCloud fetch failed: ${error.message}`
    });
  }
}

async function serveStatic(req, res) {
  const urlPath = req.url === '/' ? '/index.html' : req.url;
  const safePath = normalize(join(publicDir, urlPath));

  if (!safePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const content = await readFile(safePath);
    const ext = extname(safePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = createServer(async (req, res) => {
  if (!req.url) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  if (req.url.startsWith('/api/uploads')) {
    await handleUploads(req, res);
    return;
  }

  await serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`cheefqueef tracker running on port ${PORT}`);
});
