const state = {
  workbook: null,
  research: {},
  selections: {},
  selectedVariants: {},
  hierarchy: {
    typeOptions: [],
    suggestions: {},
    products: [],
  },
  hierarchyAssignments: {},
  search: "",
  imageQueue: {
    variantKeys: [],
    index: 0,
    imageIndex: 0,
  },
  progressAfter: 0,
  progressTimer: null,
  queueOpenedDuringResearch: false,
  pageIndex: 0,
  pageSize: 10,
  activeView: "import",
};

const qs = (selector) => document.querySelector(selector);
const qsa = (selector) => Array.from(document.querySelectorAll(selector));

const money = (value) => `₹${Number(value || 0).toFixed(2)}`;

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const allVariants = () =>
  (state.workbook?.grouped || []).flatMap((product) =>
    product.variants.map((variant) => ({ product, variant }))
  );

const variantLabel = (variantKey) => {
  const entry = allVariants().find((item) => item.variant.variant_key === variantKey);
  return entry ? `${entry.product.productname} / ${entry.variant.variantname}` : variantKey;
};

const variantEntry = (variantKey) =>
  allVariants().find((item) => item.variant.variant_key === variantKey) || null;

const filteredVariantEntries = () => {
  const entries = allVariants();
  const term = state.search.trim().toLowerCase();
  const filtered = term ? entries.filter(({ product, variant }) =>
    [
      product.productname,
      product.categoryname,
      product.typename,
      product.sectionname,
      product.menuname,
      variant.variantname,
      variant.sku,
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(term))
  ) : entries;

  return filtered
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => {
      const aExisting = a.variant.importStatus === "existing-variant" ? 1 : 0;
      const bExisting = b.variant.importStatus === "existing-variant" ? 1 : 0;
      if (aExisting !== bExisting) return aExisting - bExisting;
      const productOrder = String(a.product.productname || "").localeCompare(String(b.product.productname || ""));
      if (productOrder !== 0) return productOrder;
      const variantOrder = String(a.variant.variantname || "").localeCompare(String(b.variant.variantname || ""));
      if (variantOrder !== 0) return variantOrder;
      return a.index - b.index;
    })
    .map(({ index, ...entry }) => entry);
};

const pageCount = () => Math.max(1, Math.ceil(filteredVariantEntries().length / state.pageSize));

const currentBatchEntries = () => {
  const entries = filteredVariantEntries();
  const pages = Math.max(1, Math.ceil(entries.length / state.pageSize));
  state.pageIndex = Math.min(Math.max(state.pageIndex, 0), pages - 1);
  return entries.slice(state.pageIndex * state.pageSize, (state.pageIndex + 1) * state.pageSize);
};

const currentBatchVariantKeys = () => currentBatchEntries().map(({ variant }) => variant.variant_key);

const renderBatchToolbar = () => {
  const entries = filteredVariantEntries();
  const pages = Math.max(1, Math.ceil(entries.length / state.pageSize));
  state.pageIndex = Math.min(Math.max(state.pageIndex, 0), pages - 1);
  const start = entries.length ? state.pageIndex * state.pageSize + 1 : 0;
  const end = Math.min((state.pageIndex + 1) * state.pageSize, entries.length);
  qs("#batchTitle").textContent = `Batch ${entries.length ? state.pageIndex + 1 : 0} / ${entries.length ? pages : 0}`;
  qs("#batchMeta").textContent = entries.length
    ? `Showing variants ${start}-${end} of ${entries.length}. Import limit: ${state.pageSize} variants.`
    : state.workbook ? "No variants match the search." : "Load an Excel workbook to begin.";
  qs("#prevBatchBtn").disabled = !entries.length || state.pageIndex <= 0;
  qs("#nextBatchBtn").disabled = !entries.length || state.pageIndex >= pages - 1;
};

const syncSelectedVariants = () => {
  const includeExisting = qs("#includeExisting")?.checked || false;
  allVariants().forEach(({ variant }) => {
    if (state.selectedVariants[variant.variant_key] === undefined) {
      state.selectedVariants[variant.variant_key] = false;
    }
    if (!includeExisting && variant.importStatus === "existing-variant") {
      state.selectedVariants[variant.variant_key] = false;
    }
  });
  currentBatchEntries().forEach(({ variant }) => {
    const key = variant.variant_key;
    if (state.selectedVariants[key] === undefined || state.selectedVariants[key] === false) {
      state.selectedVariants[key] = includeExisting || variant.importStatus !== "existing-variant";
    }
  });
};

const groupEntriesForRender = (entries) => {
  const grouped = [];
  const byProductKey = new Map();
  entries.forEach(({ product, variant }) => {
    let row = byProductKey.get(product.product_key);
    if (!row) {
      row = { ...product, variants: [] };
      byProductKey.set(product.product_key, row);
      grouped.push(row);
    }
    row.variants.push(variant);
  });
  return grouped;
};

const selectCurrentBatchDefaults = () => {
  const includeExisting = qs("#includeExisting")?.checked || false;
  currentBatchEntries().forEach(({ variant }) => {
    const key = variant.variant_key;
    if (state.selectedVariants[key] === undefined || state.selectedVariants[key] === false) {
      state.selectedVariants[key] = includeExisting || variant.importStatus !== "existing-variant";
    }
  });
};

const moveBatch = (delta) => {
  const pages = pageCount();
  state.pageIndex = Math.min(Math.max(state.pageIndex + delta, 0), pages - 1);
  selectCurrentBatchDefaults();
  renderProducts();
};

const getAssignedHierarchy = (product) =>
  state.hierarchyAssignments[product.product_key] ||
  state.hierarchy.suggestions[product.product_key] ||
  null;

const hierarchyLabel = (item) =>
  item ? [item.menuname, item.sectionname, item.categoryname, item.typename].filter(Boolean).join(" / ") : "Select hierarchy";

const workbookHierarchy = (product) => ({
  _useWorkbook: true,
  menuname: product.menuname,
  menuid: product.menuid,
  sectionname: product.sectionname,
  sectionid: product.sectionid,
  categoryname: product.categoryname,
  categoryid: product.categoryid,
  typename: product.typename,
  typeid: product.typeid,
});

const uniqueBy = (items, keyFn) => {
  const seen = new Set();
  const result = [];
  items.forEach((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(item);
  });
  return result;
};

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const hierarchyStats = () => {
  const options = state.hierarchy.typeOptions || [];
  const products = state.hierarchy.products || [];
  return {
    menus: uniqueBy(options, (item) => item.menuid).length,
    sections: uniqueBy(options, (item) => `${item.menuid}|${item.sectionid}`).length,
    categories: uniqueBy(options, (item) => `${item.sectionid}|${item.categoryid}`).length,
    types: options.length,
    products: products.length,
    variants: products.reduce((total, product) => total + (Array.isArray(product.variants) ? product.variants.length : 0), 0),
  };
};

const productVariants = (product) => Array.isArray(product?.variants) ? product.variants : [];

const productStatusLabel = (product) => product?.isactive === false || product?.isactive === 0 ? "Inactive" : "Active";

const variantStatusLabel = (variant) => variant?.isactive === false || variant?.isactive === 0 ? "Inactive" : "Active";

const resolveProductHierarchy = (product) => {
  if (product.menuid && product.sectionid && product.categoryid && product.typeid) return product;

  const options = state.hierarchy.typeOptions || [];
  const productCategory = normalizeName(product.categoryname);
  const productType = normalizeName(product.typename);
  const productSection = normalizeName(product.sectionname);
  const productMenu = normalizeName(product.menuname);
  const match = options.find((option) => {
    const categoryMatches =
      !productCategory ||
      normalizeName(option.categoryname) === productCategory ||
      normalizeName(option.categoryname).includes(productCategory) ||
      productCategory.includes(normalizeName(option.categoryname));
    const typeMatches =
      !productType ||
      normalizeName(option.typename) === productType ||
      normalizeName(option.typename).includes(productType) ||
      productType.includes(normalizeName(option.typename));
    const sectionMatches = !productSection || normalizeName(option.sectionname) === productSection;
    const menuMatches = !productMenu || normalizeName(option.menuname) === productMenu;
    return categoryMatches && typeMatches && sectionMatches && menuMatches;
  }) || options.find((option) => {
    const productText = normalizeName([product.productname, product.categoryname, product.typename].filter(Boolean).join(" "));
    const optionText = normalizeName([option.categoryname, option.typename].filter(Boolean).join(" "));
    return productText.includes(optionText) || optionText.includes(productCategory);
  });

  return match
    ? {
        ...product,
        menuid: product.menuid || match.menuid,
        menuname: product.menuname || match.menuname,
        sectionid: product.sectionid || match.sectionid,
        sectionname: product.sectionname || match.sectionname,
        categoryid: product.categoryid || match.categoryid,
        categoryname: product.categoryname || match.categoryname,
        typeid: product.typeid || match.typeid,
        typename: product.typename || match.typename,
      }
    : product;
};

const buildHierarchyTree = () => {
  const menus = new Map();
  (state.hierarchy.typeOptions || []).forEach((item) => {
    const menuid = item.menuid || "unknown-menu";
    const sectionid = item.sectionid || "unknown-section";
    const categoryid = item.categoryid || "unknown-category";
    const typeid = item.typeid || "unknown-type";

    if (!menus.has(menuid)) {
      menus.set(menuid, {
        id: menuid,
        name: item.menuname || "Unnamed Menu",
        sections: new Map(),
      });
    }

    const menu = menus.get(menuid);
    if (!menu.sections.has(sectionid)) {
      menu.sections.set(sectionid, {
        id: sectionid,
        name: item.sectionname || "Unnamed Section",
        categories: new Map(),
      });
    }

    const section = menu.sections.get(sectionid);
    if (!section.categories.has(categoryid)) {
      section.categories.set(categoryid, {
        id: categoryid,
        name: item.categoryname || "Unnamed Category",
        types: [],
      });
    }

    const category = section.categories.get(categoryid);
    if (!category.types.some((type) => type.id === typeid)) {
      category.types.push({
        id: typeid,
        name: item.typename || "Unnamed Type",
        products: [],
      });
    }
  });

  (state.hierarchy.products || []).forEach((rawProduct) => {
    const product = resolveProductHierarchy(rawProduct);
    const menuid = product.menuid || "unknown-menu";
    const sectionid = product.sectionid || "unknown-section";
    const categoryid = product.categoryid || "unknown-category";
    const typeid = product.typeid || "unknown-type";

    if (!menus.has(menuid)) {
      menus.set(menuid, {
        id: menuid,
        name: product.menuname || "Unknown Menu",
        sections: new Map(),
      });
    }

    const menu = menus.get(menuid);
    if (!menu.sections.has(sectionid)) {
      menu.sections.set(sectionid, {
        id: sectionid,
        name: product.sectionname || "Unknown Section",
        categories: new Map(),
      });
    }

    const section = menu.sections.get(sectionid);
    if (!section.categories.has(categoryid)) {
      section.categories.set(categoryid, {
        id: categoryid,
        name: product.categoryname || "Unknown Category",
        types: [],
      });
    }

    const category = section.categories.get(categoryid);
    let type = category.types.find((item) => item.id === typeid);
    if (!type) {
      type = {
        id: typeid,
        name: product.typename || "Unknown Type",
        products: [],
      };
      category.types.push(type);
    }

    type.products.push(product);
  });

  return Array.from(menus.values()).map((menu) => ({
    ...menu,
    sections: Array.from(menu.sections.values()).map((section) => ({
      ...section,
      categories: Array.from(section.categories.values()).map((category) => ({
        ...category,
        types: category.types.map((type) => ({
          ...type,
          products: [...type.products].sort((a, b) => String(a.productname || "").localeCompare(String(b.productname || ""))),
        })).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
      })),
    })),
  }));
};

const renderHierarchyTree = () => {
  const container = qs("#hierarchyTree");
  if (!container) return;
  const tree = buildHierarchyTree();
  const stats = hierarchyStats();

  if (!tree.length) {
    container.className = "hierarchy-tree empty";
    container.textContent = "No hierarchy loaded yet. Click Refresh Hierarchy.";
    return;
  }

  container.className = "hierarchy-tree";
  container.innerHTML = `
    <div class="hierarchy-summary">
      <div><strong>${stats.menus}</strong><span>Menus</span></div>
      <div><strong>${stats.sections}</strong><span>Sections</span></div>
      <div><strong>${stats.categories}</strong><span>Categories</span></div>
      <div><strong>${stats.types}</strong><span>Types</span></div>
      <div><strong>${stats.products}</strong><span>Products</span></div>
      <div><strong>${stats.variants}</strong><span>Variants</span></div>
    </div>
    <div class="tree-list">
      ${tree.map((menu) => `
        <details class="tree-node menu-node">
          <summary>
            <span class="node-kind">Menu</span>
            <strong>${escapeHtml(menu.name)}</strong>
            <span class="node-count">${menu.sections.length} sections</span>
            <code>${escapeHtml(menu.id)}</code>
          </summary>
          <div class="tree-children">
            ${menu.sections.map((section) => `
              <details class="tree-node section-node">
                <summary>
                  <span class="node-kind">Section</span>
                  <strong>${escapeHtml(section.name)}</strong>
                  <span class="node-count">${section.categories.length} categories</span>
                  <code>${escapeHtml(section.id)}</code>
                </summary>
                <div class="tree-children">
                  ${section.categories.map((category) => `
                    <details class="tree-node category-node">
                      <summary>
                        <span class="node-kind">Category</span>
                        <strong>${escapeHtml(category.name)}</strong>
                        <span class="node-count">${category.types.length} types</span>
                        <code>${escapeHtml(category.id)}</code>
                      </summary>
                      <div class="type-grid">
                        ${category.types.map((type) => `
                          <details class="tree-node type-node">
                            <summary>
                              <span class="node-kind">Type</span>
                              <strong>${escapeHtml(type.name)}</strong>
                              <span class="node-count">${type.products.length} products</span>
                              <code>${escapeHtml(type.id)}</code>
                            </summary>
                            <div class="tree-children product-children">
                              ${type.products.length ? type.products.map((product) => `
                                <details class="tree-node product-node">
                                  <summary>
                                    <span class="node-kind">Product</span>
                                    <strong>${escapeHtml(product.productname || "Unnamed Product")}</strong>
                                    <span class="node-count">${productVariants(product).length} variants</span>
                                    <span class="badge ${productStatusLabel(product) === "Active" ? "ok" : "warn"}">${productStatusLabel(product)}</span>
                                    <code>${escapeHtml(product.productid || "-")}</code>
                                  </summary>
                                  <div class="product-detail-row">
                                    <div><span>Code</span><strong>${escapeHtml(product.productcode || "-")}</strong></div>
                                    <div><span>Featured</span><strong>${product.isfeatured ? "Yes" : "No"}</strong></div>
                                    <div><span>Category</span><strong>${escapeHtml(product.categoryname || "-")}</strong></div>
                                    <div><span>Type</span><strong>${escapeHtml(product.typename || "-")}</strong></div>
                                  </div>
                                  <div class="variant-grid">
                                    ${productVariants(product).length ? productVariants(product).map((variant) => `
                                      <details class="variant-leaf">
                                        <summary>
                                          <span>Variant</span>
                                          <strong>${escapeHtml(variant.variantname || "Unnamed Variant")}</strong>
                                          <em>${money(variant.sellingprice)}</em>
                                        </summary>
                                        <div class="variant-details">
                                          <div><span>ID</span><code>${escapeHtml(variant.variantid || "-")}</code></div>
                                          <div><span>SKU</span><strong>${escapeHtml(variant.sku || "-")}</strong></div>
                                          <div><span>Weight</span><strong>${escapeHtml(variant.weight ?? "-")}</strong></div>
                                          <div><span>Pack</span><strong>${escapeHtml(variant.packsize ?? "-")}</strong></div>
                                          <div><span>MRP</span><strong>${money(variant.baseprice)}</strong></div>
                                          <div><span>Selling</span><strong>${money(variant.sellingprice)}</strong></div>
                                          <div><span>Discount</span><strong>${escapeHtml(variant.discountpercentage ?? 0)}%</strong></div>
                                          <div><span>Stock</span><strong>${escapeHtml(variant.stockquantity ?? "-")}</strong></div>
                                          <div><span>Status</span><strong>${variantStatusLabel(variant)}</strong></div>
                                        </div>
                                      </details>
                                    `).join("") : `<div class="empty-node">No variants under this product.</div>`}
                                  </div>
                                </details>
                              `).join("") : `<div class="empty-node">No products under this type.</div>`}
                            </div>
                          </details>
                        `).join("")}
                      </div>
                    </details>
                  `).join("")}
                </div>
              </details>
            `).join("")}
          </div>
        </details>
      `).join("")}
    </div>
  `;
};

const setActiveView = async (view) => {
  state.activeView = view;
  qs("#importView").classList.toggle("hidden", view !== "import");
  qs("#hierarchyView").classList.toggle("hidden", view !== "hierarchy");
  qs("#importTabBtn").classList.toggle("active", view === "import");
  qs("#hierarchyTabBtn").classList.toggle("active", view === "hierarchy");
  if (view === "hierarchy" && !(state.hierarchy.typeOptions || []).length) {
    await loadHierarchy();
  }
  if (view === "hierarchy") renderHierarchyTree();
};

const setTreeExpanded = (expanded) => {
  qsa("#hierarchyTree details").forEach((node) => {
    node.open = expanded;
  });
};

const getHierarchyLevels = (assigned = {}) => {
  const options = state.hierarchy.typeOptions || [];
  const menus = uniqueBy(options, (item) => item.menuid)
    .map((item) => ({ id: item.menuid, name: item.menuname }));
  const selectedMenuId = assigned?.menuid || menus[0]?.id || "";

  const sections = uniqueBy(
    options.filter((item) => item.menuid === selectedMenuId),
    (item) => item.sectionid
  ).map((item) => ({ id: item.sectionid, name: item.sectionname }));
  const selectedSectionId = assigned?.sectionid || sections[0]?.id || "";

  const categories = uniqueBy(
    options.filter((item) => item.menuid === selectedMenuId && item.sectionid === selectedSectionId),
    (item) => item.categoryid
  ).map((item) => ({ id: item.categoryid, name: item.categoryname }));
  const selectedCategoryId = assigned?.categoryid || categories[0]?.id || "";

  const types = options.filter(
    (item) =>
      item.menuid === selectedMenuId &&
      item.sectionid === selectedSectionId &&
      item.categoryid === selectedCategoryId
  );
  const selectedTypeId = assigned?.typeid || types[0]?.typeid || "";

  return {
    menus,
    sections,
    categories,
    types,
    selectedMenuId,
    selectedSectionId,
    selectedCategoryId,
    selectedTypeId,
  };
};

const optionHtml = (items, selectedId, labelKey = "name", idKey = "id") =>
  items
    .map((item) => {
      const id = item[idKey];
      return `<option value="${escapeHtml(id)}" ${id === selectedId ? "selected" : ""}>${escapeHtml(item[labelKey] || "-")}</option>`;
    })
    .join("");

const assignHierarchyByTypeId = (productKey, typeid) => {
  const selected = state.hierarchy.typeOptions.find((option) => option.typeid === typeid);
  if (selected) {
    state.hierarchyAssignments[productKey] = selected;
  }
  return selected;
};

const assignHierarchyByLevel = (productKey, level, value) => {
  const current = state.hierarchyAssignments[productKey] || state.hierarchy.suggestions[productKey] || {};
  let match = null;
  const options = state.hierarchy.typeOptions || [];

  if (level === "menu") {
    match = options.find((item) => item.menuid === value);
  } else if (level === "section") {
    match = options.find((item) => item.menuid === current.menuid && item.sectionid === value);
  } else if (level === "category") {
    match = options.find((item) => item.menuid === current.menuid && item.sectionid === current.sectionid && item.categoryid === value);
  } else if (level === "type") {
    match = options.find((item) => item.typeid === value);
  }

  if (match) state.hierarchyAssignments[productKey] = match;
  return match;
};

const loadHierarchy = async () => {
  const result = await api("/api/hierarchy");
  state.hierarchy = {
    typeOptions: result.typeOptions || [],
    suggestions: result.suggestions || {},
    products: result.products || [],
  };
  state.hierarchyAssignments = { ...state.hierarchyAssignments, ...(result.suggestions || {}) };
  renderProducts();
  renderHierarchyTree();
  log(`Loaded hierarchy: ${(result.typeOptions || []).length} type paths`, "success");
};

const api = async (url, options = {}) => {
  const actor = qs("#adminUser")?.value?.trim() || "369DA-A";
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", "X-Import-User": actor, ...(options.headers || {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed: ${url}`);
  return data;
};

const setBusy = (busy) => {
  qsa("button:not(.dialog-live)").forEach((button) => {
    button.disabled = busy;
  });
};

const log = (message, level = "info") => {
  const box = qs("#logList");
  if (box.textContent === "No activity yet.") box.textContent = "";
  const prefix = level === "error" ? "ERROR" : level === "success" ? "OK" : "INFO";
  box.textContent += `[${new Date().toLocaleTimeString()}] ${prefix}: ${message}\n`;
  box.scrollTop = box.scrollHeight;
};

const formatProgressDetails = (details = {}) =>
  Object.entries(details)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");

const refreshResearchFromServer = async ({ openQueue = false } = {}) => {
  const result = await api("/api/research/current");
  state.research = result.research || {};
  renderProducts();
  if (openQueue && !state.queueOpenedDuringResearch && getResearchableVariantKeys().length) {
    state.queueOpenedDuringResearch = true;
    openImageDialog();
  } else if (qs("#imageDialog").open) {
    const keys = getResearchableVariantKeys();
    state.imageQueue.variantKeys = keys;
    if (state.imageQueue.index >= keys.length) state.imageQueue.index = Math.max(keys.length - 1, 0);
    renderImageDialog();
  }
};

const pollProgress = async ({ openQueue = false } = {}) => {
  try {
    const result = await api(`/api/progress?after=${state.progressAfter}`);
    const events = result.events || [];
    events.forEach((event) => {
      state.progressAfter = Math.max(state.progressAfter, event.id);
      if (event.action === "config:read" || event.action === "research:current:read") return;
      log(`SERVER ${event.action} ${formatProgressDetails(event.details)}`.trim(), event.action.includes("failed") ? "error" : "info");
    });

    const hasResearchUpdate = events.some((event) =>
      ["research:item", "research:item-cache", "research:skip-cached"].includes(event.action)
    );
    if (hasResearchUpdate) {
      await refreshResearchFromServer({ openQueue });
    }
  } catch (error) {
    log(`Progress read failed: ${error.message}`, "error");
  }
};

const startProgressPolling = ({ openQueue = false } = {}) => {
  stopProgressPolling();
  state.progressTimer = setInterval(() => {
    pollProgress({ openQueue });
  }, 900);
};

const stopProgressPolling = () => {
  if (!state.progressTimer) return;
  clearInterval(state.progressTimer);
  state.progressTimer = null;
};

const updateCounts = () => {
  const counts = state.workbook?.counts || {};
  qs("#productCount").textContent = counts.products || 0;
  qs("#variantCount").textContent = counts.variants || 0;
  qs("#imageCount").textContent = counts.images || 0;
  qs("#attributeCount").textContent = counts.attributes || 0;

  const errors = state.workbook?.errors || [];
  const errorBox = qs("#errors");
  if (!errors.length) {
    errorBox.classList.add("hidden");
    errorBox.innerHTML = "";
  } else {
    errorBox.classList.remove("hidden");
    errorBox.innerHTML = errors.map((error) => `<div>${error}</div>`).join("");
  }
};

const renderProducts = () => {
  const list = qs("#productList");
  renderBatchToolbar();
  const batchEntries = currentBatchEntries();
  const products = groupEntriesForRender(batchEntries);

  if (!products.length) {
    list.className = "product-list empty";
    list.textContent = state.workbook ? "No products match the search." : "Load an Excel workbook to begin.";
    return;
  }

  list.className = "product-list";
  list.innerHTML = products.map((product) => `
    <article class="product-card">
      <div class="product-head">
        <div>
          <div class="product-title">${product.productname}</div>
          <div class="muted">${[product.categoryname, product.typename, product.sectionname, product.menuname].filter(Boolean).join(" / ")}</div>
          <label class="hierarchy-field">
            <span>Import hierarchy</span>
            <select data-hierarchy-select="${product.product_key}">
              <option value="__workbook" ${getAssignedHierarchy(product)?._useWorkbook ? "selected" : ""}>
                Use Excel hierarchy - create missing
              </option>
              ${state.hierarchy.typeOptions.map((option) => {
                const assigned = getAssignedHierarchy(product);
                const selected = assigned?.typeid === option.typeid ? "selected" : "";
                return `<option value="${escapeHtml(option.typeid)}" ${selected}>${escapeHtml(option.label)}</option>`;
              }).join("")}
            </select>
          </label>
          <div class="muted hierarchy-preview">Selected: ${escapeHtml(hierarchyLabel(getAssignedHierarchy(product)))}</div>
        </div>
        <div class="badges">
          <span class="badge ${product.importStatus === "existing-product" ? "warn" : "ok"}">
            ${product.importStatus || "not checked"}
          </span>
          <span class="badge">${product.variants.length} variants</span>
        </div>
      </div>
      <table class="variant-table">
        <thead>
          <tr>
            <th>Import</th>
            <th>Variant</th>
            <th>Weight</th>
            <th>MRP</th>
            <th>Selling</th>
            <th>Stock</th>
            <th>Status</th>
            <th>Main Image</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${product.variants.map((variant) => {
            const selected = state.selections[variant.variant_key] || variant.variantimage || "";
            const checked = state.selectedVariants[variant.variant_key] !== false;
            return `
              <tr>
                <td><input class="import-check" type="checkbox" data-import-toggle="${variant.variant_key}" ${checked ? "checked" : ""} /></td>
                <td><strong>${variant.variantname}</strong><br><span class="muted">${variant.sku || "No SKU"}</span></td>
                <td>${variant.weight || "-"} ${variant.weight_unit || ""}</td>
                <td>${money(variant.baseprice)}</td>
                <td>${money(variant.sellingprice)}</td>
                <td>${variant.stockquantity}</td>
                <td><span class="badge ${variant.importStatus === "existing-variant" ? "warn" : "ok"}">${variant.importStatus || "not checked"}</span></td>
                <td>${selected ? `<img class="image-preview" src="${selected}" onerror="this.style.display='none'" />` : "No image selected"}</td>
                <td><button class="image-btn" data-image-picker="${variant.variant_key}" data-title="${product.productname} / ${variant.variantname}">Choose</button></td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </article>
  `).join("");

  qsa("[data-image-picker]").forEach((button) => {
    button.addEventListener("click", () => openImageDialog(button.dataset.imagePicker));
  });

  qsa("[data-import-toggle]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      state.selectedVariants[checkbox.dataset.importToggle] = checkbox.checked;
    });
  });

  qsa("[data-hierarchy-select]").forEach((select) => {
    select.addEventListener("change", () => {
      const product = (state.workbook?.grouped || []).find((item) => item.product_key === select.dataset.hierarchySelect);
      if (select.value === "__workbook" && product) {
        state.hierarchyAssignments[select.dataset.hierarchySelect] = workbookHierarchy(product);
        renderProducts();
        return;
      }
      const selected = state.hierarchy.typeOptions.find((option) => option.typeid === select.value);
      if (selected) {
        state.hierarchyAssignments[select.dataset.hierarchySelect] = selected;
      } else {
        delete state.hierarchyAssignments[select.dataset.hierarchySelect];
      }
      renderProducts();
    });
  });
};

const getResearchableVariantKeys = () =>
  currentBatchEntries()
    .map(({ variant }) => variant.variant_key)
    .filter((key) => (state.research[key]?.images || []).length);

const openImageDialog = (variantKey = null) => {
  const keys = getResearchableVariantKeys();
  if (!keys.length) {
    log("No researched images available. Click Research Images first.", "error");
    return;
  }

  state.imageQueue.variantKeys = keys;
  state.imageQueue.index = variantKey ? keys.indexOf(variantKey) : 0;
  if (state.imageQueue.index < 0) state.imageQueue.index = 0;
  state.imageQueue.imageIndex = 0;

  renderImageDialog();
  qs("#imageDialog").showModal();
};

const renderImageDialog = () => {
  const keys = state.imageQueue.variantKeys;
  const variantKey = keys[state.imageQueue.index];
  const images = state.research[variantKey]?.images || [];
  const details = state.research[variantKey]?.details || {};
  const entry = variantEntry(variantKey);
  const product = entry?.product || {};
  const variant = entry?.variant || {};
  const assignedHierarchy = getAssignedHierarchy(product);
  const hierarchyLevels = getHierarchyLevels(assignedHierarchy);
  const selectedUrl = state.selections[variantKey];
  const imageIndex = Math.min(state.imageQueue.imageIndex, Math.max(images.length - 1, 0));
  const image = images[imageIndex];
  const imageSelectionUrl = image ? image.localUrl || image.url : "";
  const container = qs("#dialogImages");

  state.imageQueue.imageIndex = imageIndex;
  qs("#dialogTitle").textContent = variantLabel(variantKey);
  qs("#dialogMeta").textContent = `${state.imageQueue.index + 1} of ${keys.length} variants - image ${imageIndex + 1} of ${images.length}`;
  qs("#prevVariantBtn").disabled = state.imageQueue.index <= 0;
  qs("#nextVariantBtn").disabled = state.imageQueue.index >= keys.length - 1;

  if (!image) {
    container.innerHTML = "<p>No researched images for this variant.</p>";
    return;
  }

  container.innerHTML = `
    <div class="choice ${selectedUrl === imageSelectionUrl ? "selected" : ""}">
      <div class="image-pane">
        <div class="main-image-wrap">
          <img class="main-image" src="${image.url}" onerror="this.src='${image.thumbnail || image.url}'" />
        </div>
        <div class="image-meta">
          <strong>${imageIndex + 1} of ${images.length}</strong>
          <span>${image.localUrl ? "Downloaded locally" : `Download failed: ${image.downloadError || "using source URL"}`}</span>
        </div>
        <div class="inline-image-actions">
          <button class="ghost dialog-live" type="button" data-inline-image-prev>Previous Image</button>
          <button class="ghost dialog-live" type="button" data-inline-image-next>Next Image</button>
        </div>
        <div class="thumb-strip">
          ${images.map((thumb, index) => `
            <img
              class="${index === imageIndex ? "active" : ""}"
              src="${thumb.thumbnail || thumb.url}"
              data-thumb-index="${index}"
              title="Image ${index + 1}"
            />
          `).join("")}
        </div>
      </div>
      <div class="details-pane">
        <div class="popup-hierarchy-editor" data-popup-hierarchy="${product.product_key}">
          <label>
            <span>Menu</span>
            <select data-popup-hierarchy-level="menu">
              ${optionHtml(hierarchyLevels.menus, hierarchyLevels.selectedMenuId)}
            </select>
          </label>
          <label>
            <span>Section</span>
            <select data-popup-hierarchy-level="section">
              ${optionHtml(hierarchyLevels.sections, hierarchyLevels.selectedSectionId)}
            </select>
          </label>
          <label>
            <span>Category</span>
            <select data-popup-hierarchy-level="category">
              ${optionHtml(hierarchyLevels.categories, hierarchyLevels.selectedCategoryId)}
            </select>
          </label>
          <label>
            <span>Type</span>
            <select data-popup-hierarchy-level="type">
              ${optionHtml(hierarchyLevels.types, hierarchyLevels.selectedTypeId, "typename", "typeid")}
            </select>
          </label>
        </div>
        <div class="variant-detail-panel">
          <div class="detail-grid">
            <div><strong>Hierarchy</strong><span>${escapeHtml(hierarchyLabel(assignedHierarchy))}</span></div>
            <div><strong>Weight</strong><span>${escapeHtml([variant.weight, variant.weight_unit].filter(Boolean).join(" ") || "-")}</span></div>
            <div><strong>MRP</strong><span>${money(variant.baseprice)}</span></div>
            <div><strong>Selling</strong><span>${money(variant.sellingprice)}</span></div>
            <div><strong>Stock</strong><span>${escapeHtml(variant.stockquantity ?? "-")}</span></div>
          </div>
          <div class="detail-copy">
            <strong>Description</strong>
            <p>${escapeHtml(details.fullDescription || product.fulldescription || product.shortdescription || "No description researched yet.")}</p>
          </div>
          <div class="detail-columns single">
            <div>
              <strong>Attributes</strong>
              <ul>
                ${(details.attributes || [])
                  .slice(0, 8)
                  .map((attr) => `<li><b>${escapeHtml(attr.attributename)}:</b> ${escapeHtml(attr.attributevalue)}</li>`)
                  .join("") || "<li>No attributes researched yet.</li>"}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  qsa("[data-thumb-index]").forEach((thumb) => {
    thumb.addEventListener("click", () => {
      state.imageQueue.imageIndex = Number(thumb.dataset.thumbIndex || 0);
      renderImageDialog();
    });
  });

  qsa("[data-inline-image-prev]").forEach((button) => {
    button.addEventListener("click", () => moveImage(-1));
  });

  qsa("[data-inline-image-next]").forEach((button) => {
    button.addEventListener("click", () => moveImage(1));
  });

  qsa("[data-popup-hierarchy-level]").forEach((select) => {
    select.addEventListener("change", () => {
      assignHierarchyByLevel(product.product_key, select.dataset.popupHierarchyLevel, select.value);
      renderProducts();
      renderImageDialog();
    });
  });
};

const moveImage = (delta) => {
  const variantKey = state.imageQueue.variantKeys[state.imageQueue.index];
  const images = state.research[variantKey]?.images || [];
  if (!images.length) return;
  state.imageQueue.imageIndex = (state.imageQueue.imageIndex + delta + images.length) % images.length;
  renderImageDialog();
};

const moveVariant = (delta) => {
  const keys = state.imageQueue.variantKeys;
  if (!keys.length) return;
  state.imageQueue.index = Math.min(Math.max(state.imageQueue.index + delta, 0), keys.length - 1);
  state.imageQueue.imageIndex = 0;
  renderImageDialog();
};

const chooseCurrentImageAndNext = () => {
  const keys = state.imageQueue.variantKeys;
  const variantKey = keys[state.imageQueue.index];
  const images = state.research[variantKey]?.images || [];
  const image = images[state.imageQueue.imageIndex];
  const imageUrl = image?.localUrl || image?.url;
  if (!imageUrl) return;

  state.selections[variantKey] = imageUrl;
  state.selectedVariants[variantKey] = true;
  renderProducts();

  if (state.imageQueue.index >= keys.length - 1) {
    log(`Image queue complete. Selected images: ${Object.keys(state.selections).length}`, "success");
    renderImageDialog();
    return;
  }

  moveVariant(1);
};

const loadConfig = async () => {
  const config = await api("/api/config");
  qs("#excelPath").value = config.defaultExcelPath;
  qs("#adminUser").value = config.defaultAdminUser;
  qs("#apiBaseLabel").textContent = config.apiBaseUrl;
};

const loadWorkbook = async () => {
  const excelPath = qs("#excelPath").value.trim();
  if (!excelPath) return;
  setBusy(true);
  try {
    state.workbook = await api("/api/workbook/load", {
      method: "POST",
      body: JSON.stringify({ path: excelPath, adminUser: qs("#adminUser").value.trim() || "369DA-A" }),
    });
    state.research = {};
    state.selections = {};
    state.selectedVariants = {};
    state.hierarchyAssignments = {};
    state.pageIndex = 0;
    syncSelectedVariants();
    updateCounts();
    renderProducts();
    await refreshResearchFromServer();
    await loadHierarchy();
    await checkExisting({ keepBusy: true });
    log(`Loaded workbook: ${excelPath}`, "success");
  } catch (error) {
    log(error.message, "error");
  } finally {
    setBusy(false);
  }
};

const uploadWorkbook = async (file) => {
  if (!file) return;
  setBusy(true);
  try {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/workbook/upload", {
      method: "POST",
      headers: { "X-Import-User": qs("#adminUser").value.trim() || "369DA-A" },
      body,
    });
    state.workbook = await response.json();
    if (!response.ok) throw new Error(state.workbook.message || "Upload failed");
    state.research = {};
    state.selections = {};
    state.selectedVariants = {};
    state.hierarchyAssignments = {};
    state.pageIndex = 0;
    syncSelectedVariants();
    updateCounts();
    renderProducts();
    await refreshResearchFromServer();
    await loadHierarchy();
    await checkExisting({ keepBusy: true });
    log(`Uploaded workbook: ${file.name}`, "success");
  } catch (error) {
    log(error.message, "error");
  } finally {
    setBusy(false);
  }
};

const checkExisting = async ({ silent = false, keepBusy = false } = {}) => {
  if (!keepBusy) setBusy(true);
  try {
    state.workbook = await api("/api/check-existing", {
      method: "POST",
      body: JSON.stringify({ adminUser: qs("#adminUser").value.trim() || "369DA-A" }),
    });
    syncSelectedVariants();
    renderProducts();
    if (!silent) log(`Checked existing products. Existing products: ${state.workbook.existingCount || 0}`, "success");
  } catch (error) {
    log(error.message, "error");
  } finally {
    if (!keepBusy) setBusy(false);
  }
};

const researchImages = async () => {
  const variantKeys = currentBatchVariantKeys();
  if (!variantKeys.length) {
    log("No variants in this batch to research.", "error");
    return;
  }
  setBusy(true);
  state.queueOpenedDuringResearch = false;
  startProgressPolling({ openQueue: true });
  try {
    const result = await api("/api/research", {
      method: "POST",
      body: JSON.stringify({ limit: 5, variantKeys, adminUser: qs("#adminUser").value.trim() || "369DA-A" }),
    });
    state.research = result.research || {};
    renderProducts();
    log(`Researched images for batch ${state.pageIndex + 1}.`, "success");
    if (!qs("#imageDialog").open) openImageDialog();
  } catch (error) {
    log(error.message, "error");
  } finally {
    await pollProgress({ openQueue: true });
    stopProgressPolling();
    setBusy(false);
  }
};

const importSelected = async () => {
  const batchKeys = new Set(currentBatchVariantKeys());
  const includeExisting = qs("#includeExisting").checked;
  const selectedVariantKeys = currentBatchEntries()
    .filter(({ variant }) => includeExisting || variant.importStatus !== "existing-variant")
    .map(({ variant }) => variant.variant_key)
    .filter((key) => batchKeys.has(key) && state.selectedVariants[key] !== false);

  if (!selectedVariantKeys.length) {
    log("Select at least one variant from the current batch to import.", "error");
    return;
  }

  if (selectedVariantKeys.length > state.pageSize) {
    log(`Only ${state.pageSize} variants can be imported at a time.`, "error");
    return;
  }

  if (!confirm(`Start import for this batch? Variants selected: ${selectedVariantKeys.length}.`)) return;
  const researchImages = selectedVariantKeys.reduce((map, key) => {
    map[key] = (state.research[key]?.images || [])
      .map((image) => image.localUrl || image.url)
      .filter(Boolean);
    return map;
  }, {});

  setBusy(true);
  startProgressPolling();
  try {
    const result = await api("/api/import", {
      method: "POST",
      body: JSON.stringify({
        selections: state.selections,
        researchImages,
        hierarchyAssignments: state.hierarchyAssignments,
        selectedVariantKeys,
        includeExistingProducts: qs("#includeExisting").checked,
        defaultAdminUser: qs("#adminUser").value.trim() || "369DA-A",
      }),
    });
    log(`Import finished. Variants imported: ${(result.imported || []).length}`, "success");
    await checkExisting({ silent: true, keepBusy: true });
  } catch (error) {
    log(error.message, "error");
  } finally {
    await pollProgress();
    stopProgressPolling();
    setBusy(false);
  }
};

document.addEventListener("DOMContentLoaded", async () => {
  await loadConfig();
  qs("#loadPathBtn").addEventListener("click", loadWorkbook);
  qs("#excelUpload").addEventListener("change", (event) => uploadWorkbook(event.target.files[0]));
  qs("#checkBtn").addEventListener("click", checkExisting);
  qs("#researchBtn").addEventListener("click", researchImages);
  qs("#reviewImagesBtn").addEventListener("click", () => openImageDialog());
  qs("#importBtn").addEventListener("click", importSelected);
  qs("#importTabBtn").addEventListener("click", () => setActiveView("import"));
  qs("#hierarchyTabBtn").addEventListener("click", () => window.open("./hierarchy.html", "_blank"));
  qs("#expandTreeBtn").addEventListener("click", () => setTreeExpanded(true));
  qs("#collapseTreeBtn").addEventListener("click", () => setTreeExpanded(false));
  qs("#refreshHierarchyBtn").addEventListener("click", async () => {
    setBusy(true);
    try {
      await loadHierarchy();
      setActiveView("hierarchy");
    } catch (error) {
      log(error.message, "error");
    } finally {
      setBusy(false);
    }
  });
  qs("#includeExisting").addEventListener("change", () => {
    syncSelectedVariants();
    renderProducts();
  });
  qs("#prevBatchBtn").addEventListener("click", () => moveBatch(-1));
  qs("#nextBatchBtn").addEventListener("click", () => moveBatch(1));
  qs("#closeDialogBtn").addEventListener("click", () => qs("#imageDialog").close());
  qs("#prevVariantBtn").addEventListener("click", () => moveVariant(-1));
  qs("#nextVariantBtn").addEventListener("click", () => moveVariant(1));
  qs("#skipVariantBtn").addEventListener("click", () => moveVariant(1));
  qs("#chooseCurrentImageBtn").addEventListener("click", chooseCurrentImageAndNext);
  document.addEventListener("keydown", (event) => {
    if (!qs("#imageDialog").open) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (event.key === "ArrowLeft") moveImage(-1);
    if (event.key === "ArrowRight") moveImage(1);
    if (event.key === "ArrowUp") moveVariant(-1);
    if (event.key === "ArrowDown") moveVariant(1);
    if (event.key === "Enter") chooseCurrentImageAndNext();
  });
  qs("#searchInput").addEventListener("input", (event) => {
    state.search = event.target.value;
    state.pageIndex = 0;
    selectCurrentBatchDefaults();
    renderProducts();
  });
});
