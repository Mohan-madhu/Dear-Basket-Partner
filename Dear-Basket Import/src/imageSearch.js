const axios = require("axios");
const cheerio = require("cheerio");

const isGoodImageUrl = (url) =>
  /^https?:\/\//i.test(url || "") &&
  !/logo|sprite|favicon|base64|blank|placeholder/i.test(url);

const uniqueImages = (images, limit) => {
  const seen = new Set();
  const result = [];
  for (const image of images) {
    if (!isGoodImageUrl(image.url)) continue;
    const key = image.url.split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(image);
    if (result.length >= limit) break;
  }
  return result;
};

const searchBingImages = async (query, limit = 5) => {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`;
  const response = await axios.get(url, {
    timeout: 30000,
    headers: {
      "User-Agent": "Mozilla/5.0 DearBasketImport/1.0",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  const $ = cheerio.load(response.data);
  const candidates = [];

  $("a.iusc").each((_, node) => {
    const metaRaw = $(node).attr("m");
    if (!metaRaw) return;
    try {
      const meta = JSON.parse(metaRaw);
      candidates.push({
        url: meta.murl,
        thumbnail: meta.turl || meta.murl,
        source: meta.purl || "Bing Images",
        title: meta.t || query,
      });
    } catch {
      // Ignore malformed search metadata.
    }
  });

  $("img").each((_, node) => {
    const src = $(node).attr("src") || $(node).attr("data-src");
    if (src) {
      candidates.push({
        url: src,
        thumbnail: src,
        source: "Bing Images",
        title: query,
      });
    }
  });

  return uniqueImages(candidates, limit);
};

const searchVariantImages = async (query, limit = 5) => {
  try {
    const images = await searchBingImages(query, limit);
    if (images.length) return images;
  } catch (error) {
    console.warn(`Image search failed for ${query}:`, error.message);
  }

  return [];
};

module.exports = { searchVariantImages };
