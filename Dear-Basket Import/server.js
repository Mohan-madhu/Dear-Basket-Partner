require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

const { parseWorkbook } = require("./src/excel");
const { createImportClient } = require("./src/importClient");
const { searchVariantImages } = require("./src/imageSearch");
const { downloadImagesForVariant, findCachedImagesForVariant } = require("./src/imageCache");
const { researchVariantDetails, readCachedDetails } = require("./src/detailResearch");
const { importSelection } = require("./src/importer");

const app = express();
const upload = multer({ dest: path.join(__dirname, "uploads") });
const port = Number(process.env.PORT || 4314);

let currentWorkbook = null;
let currentResearch = {};
let progressSeq = 0;
const progressEvents = [];

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));

const nowLabel = () => new Date().toLocaleString("en-IN", { hour12: true });

const getActor = (req) =>
  String(
    req.headers["x-import-user"] ||
      req.body?.defaultAdminUser ||
      req.body?.adminUser ||
      process.env.DEFAULT_ADMIN_USER ||
      "UNKNOWN"
  ).trim() || "UNKNOWN";

const logAction = (req, action, details = {}) => {
  const actor = getActor(req);
  const detailText = Object.entries(details)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");
  console.log(`[${nowLabel()}] user=${actor} action=${action}${detailText ? ` ${detailText}` : ""}`);
  progressSeq += 1;
  progressEvents.push({
    id: progressSeq,
    time: nowLabel(),
    user: actor,
    action,
    details,
  });
  if (progressEvents.length > 500) progressEvents.shift();
};

const hydrateCachedResearch = (workbook, limit = 5) => {
  let hydrated = 0;
  for (const product of workbook.grouped || []) {
    for (const variant of product.variants || []) {
      const images = findCachedImagesForVariant(variant.variant_key, limit);
      if (!images.length) continue;
      currentResearch[variant.variant_key] = {
        query: "Local downloaded cache",
        images,
        details: readCachedDetails(variant.variant_key),
      };
      hydrated += 1;
    }
  }
  return hydrated;
};

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const flattenHierarchy = ({ menus, types }) => {
  const menuItems = Array.isArray(menus?.Response) ? menus.Response : [];
  const typeItems = Array.isArray(types?.Response) ? types.Response : [];
  return typeItems.map((type) => ({
    typeid: type.transid,
    typename: type.name,
    categoryid: type.categoryid,
    categoryname: type.categoryname,
    sectionid: type.sectionid,
    sectionname: type.sectionname,
    menuid: type.menuid,
    menuname: type.menuname,
    label: [type.menuname, type.sectionname, type.categoryname, type.name].filter(Boolean).join(" / "),
    menu: menuItems.find((menu) => menu.transid === type.menuid) || null,
  }));
};

const scoreHierarchyMatch = (product, option) => {
  const haystack = normalizeName([
    product.productname,
    product.categoryname,
    product.typename,
  ].filter(Boolean).join(" "));
  const optionText = normalizeName([
    option.menuname,
    option.sectionname,
    option.categoryname,
    option.typename,
  ].filter(Boolean).join(" "));
  let score = 0;
  if (normalizeName(option.menuname).includes("vegetable") || normalizeName(option.menuname).includes("grocer")) score += 25;
  if (haystack.includes(normalizeName(option.categoryname)) || normalizeName(option.categoryname).includes("masala")) score += 35;
  if (haystack.includes(normalizeName(option.typename))) score += 45;
  if (haystack.includes("aachi") && normalizeName(option.typename).includes("aachi")) score += 60;
  if ((haystack.includes("masala") || haystack.includes("powder") || haystack.includes("spice")) && optionText.includes("masala")) score += 40;
  return score;
};

const suggestHierarchyForWorkbook = (workbook, typeOptions) => {
  const assignments = {};
  for (const product of workbook?.grouped || []) {
    const scored = [...typeOptions]
      .map((option) => ({ option, score: scoreHierarchyMatch(product, option) }))
      .sort((a, b) => b.score - a.score);
    const best = scored[0];
    if (!best || best.score < 55) continue;
    assignments[product.product_key] = best.option;
  }
  return assignments;
};

const getClient = () =>
  createImportClient({
    apiBaseUrl: process.env.DEAR_BASKET_API_URL || "https://git-pipeline.metatronhost.in/node/API/DEARBASKET",
    backendBaseUrl: process.env.DEAR_BASKET_BASE_URL || "https://git-pipeline.metatronhost.in/node",
  });

app.get("/api/config", (req, res) => {
  logAction(req, "config:read");
  res.json({
    defaultExcelPath:
      process.env.DEFAULT_EXCEL_PATH ||
      "D:\\part\\DearBasket_Grocery_Single_Sheet_Product_Import_Template - Copy.xlsx",
    defaultAdminUser: process.env.DEFAULT_ADMIN_USER || "369DA-A",
    apiBaseUrl: process.env.DEAR_BASKET_API_URL || "https://git-pipeline.metatronhost.in/node/API/DEARBASKET",
  });
});

app.get("/api/progress", (req, res) => {
  const after = Number(req.query.after || 0);
  res.json({
    lastId: progressSeq,
    events: progressEvents.filter((event) => event.id > after),
  });
});

app.get("/api/research/current", (req, res) => {
  logAction(req, "research:current:read", { variants: Object.keys(currentResearch).length });
  res.json({ research: currentResearch });
});

app.get("/api/hierarchy", async (req, res, next) => {
  try {
    logAction(req, "hierarchy:load:start");
    const client = getClient();
    const [menus, types, productsResponse, variantsResponse] = await Promise.all([
      client.get("MenuSectionCategory"),
      client.get("Type"),
      client.get("Products_new"),
      client.get("ProductVariant"),
    ]);
    const typeOptions = flattenHierarchy({ menus, types });
    const products = Array.isArray(productsResponse?.Response) ? productsResponse.Response : [];
    const variants = Array.isArray(variantsResponse?.Response) ? variantsResponse.Response : [];
    const variantsByProduct = variants.reduce((map, variant) => {
      const productid = String(variant.productid || "");
      if (!productid) return map;
      if (!map.has(productid)) map.set(productid, []);
      map.get(productid).push(variant);
      return map;
    }, new Map());
    const productsWithVariants = products.map((product) => ({
      ...product,
      variants: Array.isArray(product.variants) && product.variants.length
        ? product.variants
        : variantsByProduct.get(String(product.productid || "")) || [],
    }));
    const suggestions = currentWorkbook ? suggestHierarchyForWorkbook(currentWorkbook, typeOptions) : {};
    logAction(req, "hierarchy:load:success", {
      menus: Array.isArray(menus?.Response) ? menus.Response.length : 0,
      types: typeOptions.length,
      products: products.length,
      variants: variants.length,
      suggestions: Object.keys(suggestions).length,
    });
    res.json({
      menus: menus?.Response || [],
      types: types?.Response || [],
      products: productsWithVariants,
      variants,
      typeOptions,
      suggestions,
    });
  } catch (error) {
    logAction(req, "hierarchy:load:failed", { error: error.message });
    next(error);
  }
});

app.post("/api/workbook/load", async (req, res, next) => {
  try {
    const workbookPath = req.body.path;
    logAction(req, "workbook:load:start", { path: workbookPath });
    currentWorkbook = parseWorkbook(workbookPath);
    currentResearch = {};
    const cachedVariants = hydrateCachedResearch(currentWorkbook);
    logAction(req, "workbook:load:success", {
      source: currentWorkbook.sourceFormat,
      products: currentWorkbook.counts?.products,
      variants: currentWorkbook.counts?.variants,
      cachedVariants,
      errors: currentWorkbook.errors?.length || 0,
    });
    res.json(currentWorkbook);
  } catch (error) {
    logAction(req, "workbook:load:failed", { error: error.message });
    next(error);
  }
});

app.post("/api/workbook/upload", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file?.path) {
      logAction(req, "workbook:upload:failed", { error: "missing-file" });
      return res.status(400).json({ message: "Excel file is required." });
    }
    logAction(req, "workbook:upload:start", { filename: req.file.originalname });
    currentWorkbook = parseWorkbook(req.file.path);
    currentResearch = {};
    const cachedVariants = hydrateCachedResearch(currentWorkbook);
    logAction(req, "workbook:upload:success", {
      source: currentWorkbook.sourceFormat,
      products: currentWorkbook.counts?.products,
      variants: currentWorkbook.counts?.variants,
      cachedVariants,
      errors: currentWorkbook.errors?.length || 0,
    });
    res.json(currentWorkbook);
  } catch (error) {
    logAction(req, "workbook:upload:failed", { error: error.message });
    next(error);
  }
});

app.get("/api/workbook/current", (req, res) => {
  logAction(req, "workbook:current:read", {
    loaded: currentWorkbook ? "yes" : "no",
    products: currentWorkbook?.counts?.products || 0,
    variants: currentWorkbook?.counts?.variants || 0,
  });
  res.json(currentWorkbook || { products: [], variants: [], images: [], attributes: [], grouped: [] });
});

app.post("/api/check-existing", async (req, res, next) => {
  try {
    if (!currentWorkbook) {
      logAction(req, "existing:check:failed", { error: "no-workbook" });
      return res.status(400).json({ message: "Load a workbook first." });
    }

    logAction(req, "existing:check:start", { products: currentWorkbook.counts?.products || 0 });
    const client = getClient();
    const productsResponse = await client.get("Products_new");
    const existingProducts = Array.isArray(productsResponse?.Response)
      ? productsResponse.Response
      : [];

    const byName = new Map(
      existingProducts.map((item) => [
        String(item.productname || "").trim().toLowerCase(),
        item,
      ])
    );

    const grouped = currentWorkbook.grouped.map((product) => {
      const existing = byName.get(String(product.productname || "").trim().toLowerCase()) || null;
      const existingVariants = Array.isArray(existing?.variants) ? existing.variants : [];
      const variantNameSet = new Set(
        existingVariants.map((variant) => String(variant.variantname || "").trim().toLowerCase())
      );

      return {
        ...product,
        importStatus: existing ? "existing-product" : "new-product",
        existingProductId: existing?.productid || null,
        variants: product.variants.map((variant) => ({
          ...variant,
          importStatus: variantNameSet.has(String(variant.variantname || "").trim().toLowerCase())
            ? "existing-variant"
            : "new-variant",
        })),
      };
    });

    currentWorkbook = { ...currentWorkbook, grouped, existingCount: grouped.filter((p) => p.existingProductId).length };
    logAction(req, "existing:check:success", {
      backendProducts: existingProducts.length,
      existing: currentWorkbook.existingCount || 0,
      new: grouped.length - (currentWorkbook.existingCount || 0),
    });
    res.json(currentWorkbook);
  } catch (error) {
    logAction(req, "existing:check:failed", { error: error.message });
    next(error);
  }
});

app.post("/api/research", async (req, res, next) => {
  try {
    if (!currentWorkbook) {
      logAction(req, "research:failed", { error: "no-workbook" });
      return res.status(400).json({ message: "Load a workbook first." });
    }

    const limit = Number(req.body.limit || 5);
    const selectedKeys = new Set(req.body.variantKeys || []);
    const targets = currentWorkbook.grouped.flatMap((product) =>
      product.variants
        .filter((variant) => selectedKeys.size === 0 || selectedKeys.has(variant.variant_key))
        .map((variant) => ({ product, variant }))
    );

    logAction(req, "research:start", { variants: targets.length, limit });
    for (const target of targets) {
      const key = target.variant.variant_key;
      if (currentResearch[key]?.images?.length && currentResearch[key]?.details) {
        logAction(req, "research:skip-cached", {
          product: target.product.productname,
          variant: target.variant.variantname,
          images: currentResearch[key].images.length,
          details: "yes",
        });
        continue;
      }
      if (currentResearch[key]?.images?.length && !currentResearch[key]?.details) {
        currentResearch[key].details = await researchVariantDetails(target);
        logAction(req, "research:details", {
          product: target.product.productname,
          variant: target.variant.variantname,
          sources: currentResearch[key].details?.sources?.length || 0,
        });
        continue;
      }
      const existingLocalImages = findCachedImagesForVariant(key, limit);
      if (existingLocalImages.length) {
        currentResearch[key] = {
          query: "Local downloaded cache",
          images: existingLocalImages,
          details: await researchVariantDetails(target),
        };
        logAction(req, "research:item-cache", {
          product: target.product.productname,
          variant: target.variant.variantname,
          images: existingLocalImages.length,
          cached: existingLocalImages.length,
          sources: currentResearch[key].details?.sources?.length || 0,
        });
        continue;
      }
      const query = [
        target.product.productname,
        target.variant.variantname,
        target.product.categoryname,
        "product pack",
      ].filter(Boolean).join(" ");
      const searchedImages = await searchVariantImages(query, limit);
      const cachedImages = await downloadImagesForVariant({
        images: searchedImages,
        variantKey: key,
        limit,
      });
      currentResearch[key] = {
        query,
        images: cachedImages,
        details: await researchVariantDetails(target),
      };
      logAction(req, "research:item", {
        product: target.product.productname,
        variant: target.variant.variantname,
        images: currentResearch[key].images.length,
        cached: currentResearch[key].images.filter((image) => image.localUrl).length,
        sources: currentResearch[key].details?.sources?.length || 0,
      });
    }

    logAction(req, "research:success", { researchedVariants: Object.keys(currentResearch).length });
    res.json({ research: currentResearch });
  } catch (error) {
    logAction(req, "research:failed", { error: error.message });
    next(error);
  }
});

app.post("/api/import", async (req, res, next) => {
  try {
    if (!currentWorkbook) {
      logAction(req, "import:failed", { error: "no-workbook" });
      return res.status(400).json({ message: "Load a workbook first." });
    }

    logAction(req, "import:start", {
      selectedImages: Object.keys(req.body.selections || {}).length,
      selectedVariants: (req.body.selectedVariantKeys || []).length,
      includeExisting: Boolean(req.body.includeExistingProducts),
      products: currentWorkbook.counts?.products || 0,
      variants: currentWorkbook.counts?.variants || 0,
    });
    const result = await importSelection({
      client: getClient(),
      workbook: currentWorkbook,
      selections: req.body.selections || {},
      researchImages: req.body.researchImages || {},
      hierarchyAssignments: req.body.hierarchyAssignments || {},
      selectedVariantKeys: req.body.selectedVariantKeys || [],
      includeExistingProducts: Boolean(req.body.includeExistingProducts),
      defaultAdminUser: req.body.defaultAdminUser || process.env.DEFAULT_ADMIN_USER || "369DA-A",
      onLog: (item) => {
        logAction(req, `import:${item.level || "info"}`, {
          message: item.message,
          productId: item.productId,
          variantId: item.variantId,
        });
      },
    });
    logAction(req, "import:success", {
      importedVariants: (result.imported || []).length,
      logLines: (result.logs || []).length,
    });
    res.json(result);
  } catch (error) {
    logAction(req, "import:failed", { error: error.message });
    next(error);
  }
});

app.use((error, req, res, next) => {
  logAction(req, "request:error", { method: req.method, path: req.path, error: error.message });
  console.error(error);
  res.status(500).json({ message: error.message || "Internal import tool error." });
});

app.listen(port, () => {
  console.log(`Dear Basket Import dashboard running at http://localhost:${port}`);
});
