const fs = require("fs");
const path = require("path");
const axios = require("axios");
const cheerio = require("cheerio");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const DETAIL_CACHE_DIR = path.join(PUBLIC_DIR, "researched-details");

const safeSegment = (value) =>
  String(value || "detail")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100) || "detail";

const compact = (value, max = 320) => {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
};

const looksEnglish = (value) => {
  const text = String(value || "");
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  const nonAscii = (text.match(/[^\x00-\x7F]/g) || []).length;
  return latin >= 20 && nonAscii <= latin * 0.25;
};

const looksRelevant = (value, product, variant) => {
  const text = String(value || "").toLowerCase();
  const productTokens = String(product || "").toLowerCase().split(/\s+/).filter((token) => token.length >= 4);
  const variantTokens = String(variant || "").toLowerCase().split(/\s+/).filter((token) => token.length >= 3);
  return [...productTokens, ...variantTokens].some((token) => text.includes(token));
};

const inferBrand = (productname) => String(productname || "").trim().split(/\s+/)[0] || "";

const detailCachePath = (variantKey) => path.join(DETAIL_CACHE_DIR, `${safeSegment(variantKey)}.json`);

const readCachedDetails = (variantKey) => {
  const filePath = detailCachePath(variantKey);
  if (!fs.existsSync(filePath)) return null;
  try {
    const details = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!details?.fullDescription || !looksEnglish(details.fullDescription)) return null;
    return { ...details, sources: [] };
  } catch {
    return null;
  }
};

const hasBadDescription = (details) =>
  !details?.fullDescription || !looksEnglish(details.fullDescription);

const writeCachedDetails = (variantKey, details) => {
  fs.mkdirSync(DETAIL_CACHE_DIR, { recursive: true });
  fs.writeFileSync(detailCachePath(variantKey), JSON.stringify(details, null, 2));
};

const searchWebSnippets = async (query, productname, variantname) => {
  const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&count=8`;
  const response = await axios.get(url, {
    timeout: 30000,
    headers: {
      "User-Agent": "Mozilla/5.0 DearBasketImport/1.0",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  const $ = cheerio.load(response.data);
  const results = [];

  $("li.b_algo").each((_, node) => {
    const title = compact($(node).find("h2").first().text(), 120);
    const link = $(node).find("h2 a").first().attr("href") || "";
    const snippet = compact($(node).find(".b_caption p").first().text() || $(node).find("p").first().text(), 280);
    if (!title && !snippet) return;
    if (!looksEnglish(`${title} ${snippet}`)) return;
    if (!looksRelevant(`${title} ${snippet}`, productname, variantname)) return;
    results.push({ title, link, snippet });
  });

  return results.slice(0, 5);
};

const buildDetails = ({ product, variant, snippets }) => {
  const productname = product.productname || "";
  const variantname = variant.variantname || "";
  const brand = inferBrand(productname);
  const snippetText = snippets
    .map((item) => item.snippet)
    .filter((snippet) => looksEnglish(snippet) && looksRelevant(snippet, productname, variantname))
    .join(" ");
  const isSpice = /masala|powder|spice|chilli|turmeric|coriander|sambar|garam/i.test(`${productname} ${variantname} ${product.categoryname}`);
  const weight = [variant.weight, variant.weight_unit].filter(Boolean).join(" ");
  const shortDescription = product.shortdescription || `${productname} ${variantname}`.trim();
  const fullDescription = compact(
    snippetText ||
      product.fulldescription ||
      (isSpice
        ? `${productname} ${variantname} is a packaged spice product for daily cooking. It can be used in curries, gravies and traditional recipes. Store in a cool, dry place after opening.`
        : `${productname} ${variantname} is a grocery product listed under ${product.categoryname || "Groceries"}.`),
    520
  );

  const attributes = [
    ["Brand", brand],
    ["Category", product.categoryname || "Groceries"],
    ["Type", product.typename || product.categoryname || "Groceries"],
    ["Pack Size", variantname],
    ["Weight", weight],
    ["Storage", isSpice ? "Store in a cool, dry place" : "Store as per pack instructions"],
    ["Usage", isSpice ? "Cooking, curries and gravies" : "Grocery use"],
  ]
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim())
    .map(([name, value], index) => ({
      attributename: name,
      attributevalue: String(value),
      displayorder: index + 1,
    }));

  return {
    query: `${productname} ${variantname} ${product.categoryname || ""}`.trim(),
    shortDescription,
    fullDescription,
    attributes,
    sources: [],
    researchedAt: new Date().toISOString(),
  };
};

const researchVariantDetails = async ({ product, variant }) => {
  const cached = readCachedDetails(variant.variant_key);
  if (cached && !hasBadDescription(cached)) return { ...cached, sources: [] };

  const query = [
    product.productname,
    variant.variantname,
    product.categoryname,
    "description ingredients product details",
  ].filter(Boolean).join(" ");

  let snippets = [];
  try {
    snippets = await searchWebSnippets(query, product.productname, variant.variantname);
  } catch {
    snippets = [];
  }

  const details = buildDetails({ product, variant, snippets });
  writeCachedDetails(variant.variant_key, details);
  return details;
};

module.exports = { researchVariantDetails, readCachedDetails };
