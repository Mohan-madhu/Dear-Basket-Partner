const axios = require("axios");
const FormData = require("form-data");
const path = require("path");
const fs = require("fs");

const contentTypeFromExtension = (filename) => {
  const extension = path.extname(filename || "").toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  return "image/jpeg";
};

const createImportClient = ({ apiBaseUrl, backendBaseUrl }) => {
  const json = axios.create({
    baseURL: apiBaseUrl,
    timeout: 60000,
    headers: { Accept: "application/json" },
  });

  const withEndpointError = async (method, endpoint, run) => {
    try {
      return await run();
    } catch (error) {
      const status = error.response?.status;
      const body = typeof error.response?.data === "string"
        ? error.response.data.replace(/\s+/g, " ").slice(0, 180)
        : JSON.stringify(error.response?.data || {}).slice(0, 180);
      error.message = `${method} ${endpoint} failed${status ? ` (${status})` : ""}: ${body || error.message}`;
      throw error;
    }
  };

  const get = async (endpoint) =>
    withEndpointError("GET", endpoint, async () => (await json.get(`/${endpoint.replace(/^\/+/, "")}`)).data);
  const post = async (endpoint, body) =>
    withEndpointError("POST", endpoint, async () => (await json.post(`/${endpoint.replace(/^\/+/, "")}`, body)).data);
  const put = async (endpoint, body) =>
    withEndpointError("PUT", endpoint, async () => (await json.put(`/${endpoint.replace(/^\/+/, "")}`, body)).data);

  const uploadBuffer = async ({ buffer, filename, contentType, uploadPath }) => {
    const form = new FormData();
    form.append("path", uploadPath);
    form.append("file", buffer, {
      filename: filename || `import-${Date.now()}.jpg`,
      contentType: contentType || "image/jpeg",
    });

    const response = await axios.post(`${backendBaseUrl}/API/DearBasket/FileUpload`, form, {
      timeout: 120000,
      headers: {
        ...form.getHeaders(),
        Accept: "application/json",
      },
    });

    return response.data?.virtualPath || response.data?.path || response.data?.filePath || null;
  };

  const uploadRemoteImage = async (imageUrl, uploadPath) => {
    if (!imageUrl) return null;
    if (imageUrl.startsWith("~/")) return imageUrl;

    if (imageUrl.startsWith("/researched-images/")) {
      const localPath = path.join(__dirname, "..", "public", imageUrl.replace(/^\/+/, ""));
      const buffer = fs.readFileSync(localPath);
      return uploadBuffer({
        buffer,
        filename: path.basename(localPath),
        contentType: contentTypeFromExtension(localPath),
        uploadPath,
      });
    }

    if (fs.existsSync(imageUrl)) {
      const buffer = fs.readFileSync(imageUrl);
      return uploadBuffer({
        buffer,
        filename: path.basename(imageUrl),
        contentType: contentTypeFromExtension(imageUrl),
        uploadPath,
      });
    }

    const response = await axios.get(imageUrl, {
      responseType: "arraybuffer",
      timeout: 60000,
      headers: {
        "User-Agent": "Mozilla/5.0 DearBasketImport/1.0",
      },
    });

    const contentType = response.headers["content-type"] || "image/jpeg";
    const extension =
      contentType.includes("png") ? ".png" :
      contentType.includes("webp") ? ".webp" :
      path.extname(new URL(imageUrl).pathname) || ".jpg";
    const filename = `import-${Date.now()}${extension}`;

    return uploadBuffer({
      buffer: Buffer.from(response.data),
      filename,
      contentType,
      uploadPath,
    });
  };

  return { get, post, put, uploadRemoteImage };
};

module.exports = { createImportClient };
