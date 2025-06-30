const express = require('express');

const router = express.Router();

const NEWS_FEEDS = [
  { name: 'Blognone', url: 'https://www.blognone.com/node/feed' },
  { name: 'BT beartai', url: 'https://www.beartai.com/feed' },
  { name: 'DroidSans', url: 'https://droidsans.com/feed' },
];

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const FETCH_TIMEOUT_MS = 8000;
const OG_TIMEOUT_MS = 4500;

let cache = {
  articles: [],
  fetchedAt: 0,
};

function decodeHtmlEntities(text) {
  if (!text) return '';
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(html) {
  return decodeHtmlEntities(html)
    .replace(/<div[^>]*class=["'][^"']*field__label[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

function isTrackingOrInvalidImage(tag, url) {
  if (!url || !(url.startsWith('http://') || url.startsWith('https://'))) {
    return true;
  }
  const lowerUrl = url.toLowerCase();
  if (
    lowerUrl.includes('facebook.com/tr') ||
    lowerUrl.includes('doubleclick.net') ||
    lowerUrl.includes('gravatar.com') ||
    lowerUrl.includes('/emoji/') ||
    lowerUrl.includes('pixel.')
  ) {
    return true;
  }
  if (/\b(?:width|height)=["']1["']/i.test(tag)) {
    return true;
  }
  return false;
}

function extractImageUrl(block) {
  if (!block) return '';

  const mediaMatch =
    block.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i);

  if (mediaMatch) {
    const mediaUrl = decodeHtmlEntities(mediaMatch[1]).trim();
    if (!isTrackingOrInvalidImage(mediaMatch[0], mediaUrl)) {
      return mediaUrl;
    }
  }

  const imgTags = block.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgTags) {
    const srcMatch =
      tag.match(/\bdata-lazy-src=["']([^"']+)["']/i) ||
      tag.match(/\bdata-src=["']([^"']+)["']/i) ||
      tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const candidate = decodeHtmlEntities(srcMatch[1]).trim();
    if (!isTrackingOrInvalidImage(tag, candidate)) {
      return candidate;
    }
  }

  return '';
}

function parseRssXml(xml, sourceName) {
  if (typeof xml !== 'string' || !xml) return [];

  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const results = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const title = stripHtml(extractTag(item, 'title'));
    const rawLink = decodeHtmlEntities(extractTag(item, 'link')).trim();
    const link = rawLink.startsWith('http://') || rawLink.startsWith('https://') ? rawLink : '';
    const pubDateRaw = stripHtml(extractTag(item, 'pubDate'));
    const rawDesc = extractTag(item, 'description');
    const rawContent = extractTag(item, 'content:encoded');
    const description = stripHtml(rawDesc || rawContent).slice(0, 280);
    const imageUrl =
      extractImageUrl(item) ||
      extractImageUrl(decodeHtmlEntities(rawContent)) ||
      extractImageUrl(decodeHtmlEntities(rawDesc));

    if (!title || !link) continue;

    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    const publishedAt =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : new Date().toISOString();

    results.push({
      id: `${sourceName.toLowerCase().replace(/\s+/g, '-')}-${i}-${Buffer.from(link).toString('base64url').slice(0, 12)}`,
      title,
      description,
      url: link,
      imageUrl,
      source: sourceName,
      publishedAt,
    });
  }

  return results;
}

function extractOgImage(html) {
  if (!html) return '';
  const patterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i,
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match) {
      const candidate = decodeHtmlEntities(match[1]).trim();
      if (!isTrackingOrInvalidImage(match[0], candidate)) {
        return candidate;
      }
    }
  }
  return '';
}

async function fetchOgImage(articleUrl) {
  try {
    const response = await fetch(articleUrl, {
      headers: { 'User-Agent': 'TechDesk-IT-Portal/1.0' },
      signal: AbortSignal.timeout(OG_TIMEOUT_MS),
    });
    if (!response.ok) return '';
    const html = await response.text();
    return extractOgImage(html);
  } catch (err) {
    return '';
  }
}

async function enrichMissingImages(articles) {
  const missing = articles.filter((a) => !a.imageUrl && a.url);
  if (missing.length === 0) return articles;

  await Promise.allSettled(
    missing.map(async (article) => {
      const ogImg = await fetchOgImage(article.url);
      if (ogImg) {
        article.imageUrl = ogImg;
      }
    })
  );

  return articles;
}

async function fetchAllFeeds() {
  const settled = await Promise.allSettled(
    NEWS_FEEDS.map(async (feed) => {
      const response = await fetch(feed.url, {
        headers: { 'User-Agent': 'TechDesk-IT-Portal/1.0' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`${feed.name} returned HTTP ${response.status}`);
      }
      const xml = await response.text();
      return parseRssXml(xml, feed.name).slice(0, 10);
    })
  );

  const seenUrls = new Set();
  const merged = [];

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      for (const article of outcome.value) {
        if (!seenUrls.has(article.url)) {
          seenUrls.add(article.url);
          merged.push(article);
        }
      }
    }
  }

  merged.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  await enrichMissingImages(merged);
  return merged;
}

router.get('/', async (req, res) => {
  try {
    const now = Date.now();
    const forceRefresh = req.query.refresh === '1';

    if (forceRefresh || !cache.articles.length || now - cache.fetchedAt > CACHE_TTL_MS) {
      const fresh = await fetchAllFeeds();
      if (fresh.length > 0) {
        cache = { articles: fresh, fetchedAt: now };
      } else if (!cache.articles.length) {
        return res.status(502).json({ message: 'ไม่สามารถดึงข่าวสาร IT จากแหล่งข่าวภายนอกได้ในขณะนี้' });
      }
    }

    let list = cache.articles;
    if (typeof req.query.source === 'string' && req.query.source.trim()) {
      const targetSource = req.query.source.trim().toLowerCase();
      list = list.filter((item) => item.source.toLowerCase() === targetSource);
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = req.query.q.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.source.toLowerCase().includes(q)
      );
    }

    const sources = Array.from(new Set(cache.articles.map((a) => a.source)));

    return res.status(200).json({
      articles: list,
      sources,
      cachedAt: new Date(cache.fetchedAt).toISOString(),
    });
  } catch (err) {
    console.error('Error fetching IT news:', err.message);
    return res.status(500).json({ message: 'เกิดข้อผิดพลาดในการโหลดข่าวสาร IT' });
  }
});

module.exports = router;
module.exports.parseRssXml = parseRssXml;
