const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const axios = require("axios");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const IMAGE_CACHE_DIR = path.join(PUBLIC_DIR, "researched-images");

const safeSegment = (value) =>
  String(value || "image")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "image";

const extensionFrom = (contentType, imageUrl) => {
  const cleanExt = (() => {
    try {
      const ext = path.extname(new URL(imageUrl).pathname).toLowerCase();
      return [".jpg", ".jpeg", ".png", ".webp"].includes(ext) ? ext : "";
    } catch {
      return "";
    }
  })();

  if (contentType?.includes("png")) return ".png";
  if (contentType?.includes("webp")) return ".webp";
  if (contentType?.includes("jpeg") || contentType?.includes("jpg")) return ".jpg";
  return cleanExt || ".jpg";
};

const downloadImage = async ({ image, variantKey, index }) => {
  const sourceUrl = image.url;
  const hash = crypto.createHash("sha1").update(sourceUrl).digest("hex").slice(0, 12);
  const variantDirName = safeSegment(variantKey);
  const variantDir = path.join(IMAGE_CACHE_DIR, variantDirName);

  fs.mkdirSync(variantDir, { recursive: true });

  const response = await axios.get(sourceUrl, {
    responseType: "arraybuffer",
    timeout: 60000,
    headers: {
      "User-Agent": "Mozilla/5.0 DearBasketImport/1.0",
      Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    },
  });

  const contentType = response.headers["content-type"] || "image/jpeg";
  if (!String(contentType).toLowerCase().startsWith("image/")) {
    throw new Error(`Not an image response: ${contentType}`);
  }

  const extension = extensionFrom(contentType, sourceUrl);
  const filename = `${String(index + 1).padStart(2, "0")}-${hash}${extension}`;
  const absolutePath = path.join(variantDir, filename);

  if (!fs.existsSync(absolutePath)) {
    fs.writeFileSync(absolutePath, Buffer.from(response.data));
  }

  const localUrl = `/researched-images/${variantDirName}/${filename}`;
  return {
    ...image,
    remoteUrl: sourceUrl,
    url: localUrl,
    thumbnail: localUrl,
    localUrl,
    localPath: absolutePath,
    contentType,
  };
};

const downloadImagesForVariant = async ({ images, variantKey, limit = 5 }) => {
  const downloaded = [];

  for (let index = 0; index < images.length && downloaded.length < limit; index += 1) {
    try {
      downloaded.push(await downloadImage({ image: images[index], variantKey, index }));
    } catch (error) {
      downloaded.push({
        ...images[index],
        remoteUrl: images[index].url,
        downloadError: error.message,
      });
    }
  }

  return downloaded;
};

const findCachedImagesForVariant = (variantKey, limit = 5) => {
  const variantDirName = safeSegment(variantKey);
  const variantDir = path.join(IMAGE_CACHE_DIR, variantDirName);
  if (!fs.existsSync(variantDir)) return [];

  return fs.readdirSync(variantDir)
    .filter((filename) => /\.(jpe?g|png|webp)$/i.test(filename))
    .sort()
    .slice(0, limit)
    .map((filename, index) => {
      const localUrl = `/researched-images/${variantDirName}/${filename}`;
      return {
        url: localUrl,
        thumbnail: localUrl,
        localUrl,
        localPath: path.join(variantDir, filename),
        source: "Local downloaded cache",
        title: `Cached image ${index + 1}`,
      };
    });
};

module.exports = { downloadImagesForVariant, findCachedImagesForVariant };
