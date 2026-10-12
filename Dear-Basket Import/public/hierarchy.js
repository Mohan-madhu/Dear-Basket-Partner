const state = {
  typeOptions: [],
  products: [],
  canvas: {
    x: 40,
    y: 40,
    scale: 1,
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    pointerId: null,
  },
};

const qs = (selector) => document.querySelector(selector);
const qsa = (selector) => Array.from(document.querySelectorAll(selector));

const money = (value) => `₹${Number(value || 0).toFixed(2)}`;
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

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

const productVariants = (product) => Array.isArray(product?.variants) ? product.variants : [];
const productStatusLabel = (product) => product?.isactive === false || product?.isactive === 0 ? "Inactive" : "Active";
const variantStatusLabel = (variant) => variant?.isactive === false || variant?.isactive === 0 ? "Inactive" : "Active";

const resolveProductHierarchy = (product) => {
  if (product.menuid && product.sectionid && product.categoryid && product.typeid) return product;

  const productCategory = normalizeName(product.categoryname);
  const productType = normalizeName(product.typename);
  const productSection = normalizeName(product.sectionname);
  const productMenu = normalizeName(product.menuname);

  const match = state.typeOptions.find((option) => {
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
  }) || state.typeOptions.find((option) => {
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

const applyCanvasTransform = () => {
  const canvas = qs("#hierarchyCanvas");
  if (!canvas) return;
  canvas.style.transform = `translate(${state.canvas.x}px, ${state.canvas.y}px) scale(${state.canvas.scale})`;
};

const resetCanvas = () => {
  state.canvas.x = 40;
  state.canvas.y = 40;
  state.canvas.scale = 1;
  applyCanvasTransform();
};

const zoomCanvas = (delta, clientX = null, clientY = null) => {
  const viewport = qs("#canvasViewport");
  if (!viewport) return;

  const rect = viewport.getBoundingClientRect();
  const pointX = (clientX ?? rect.left + rect.width / 2) - rect.left;
  const pointY = (clientY ?? rect.top + rect.height / 2) - rect.top;
  const beforeX = (pointX - state.canvas.x) / state.canvas.scale;
  const beforeY = (pointY - state.canvas.y) / state.canvas.scale;
  const nextScale = clamp(state.canvas.scale + delta, 0.35, 2.2);

  state.canvas.scale = nextScale;
  state.canvas.x = pointX - beforeX * nextScale;
  state.canvas.y = pointY - beforeY * nextScale;
  applyCanvasTransform();
};

const shouldStartPan = (target) =>
  !target.closest("summary, button, input, select, textarea, a");

const bindCanvasControls = () => {
  const viewport = qs("#canvasViewport");
  if (!viewport) return;

  viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoomCanvas(event.deltaY > 0 ? -0.08 : 0.08, event.clientX, event.clientY);
  }, { passive: false });

  viewport.addEventListener("pointerdown", (event) => {
    if (!shouldStartPan(event.target)) return;

    state.canvas.dragging = true;
    state.canvas.pointerId = event.pointerId;
    state.canvas.startX = event.clientX;
    state.canvas.startY = event.clientY;
    state.canvas.originX = state.canvas.x;
    state.canvas.originY = state.canvas.y;
    viewport.classList.add("panning");
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener("pointermove", (event) => {
    if (!state.canvas.dragging || state.canvas.pointerId !== event.pointerId) return;
    state.canvas.x = state.canvas.originX + event.clientX - state.canvas.startX;
    state.canvas.y = state.canvas.originY + event.clientY - state.canvas.startY;
    applyCanvasTransform();
  });

  const endPan = (event) => {
    if (state.canvas.pointerId !== event.pointerId) return;
    state.canvas.dragging = false;
    state.canvas.pointerId = null;
    viewport.classList.remove("panning");
    if (viewport.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId);
    }
  };

  viewport.addEventListener("pointerup", endPan);
  viewport.addEventListener("pointercancel", endPan);
};

const hierarchyStats = () => ({
  menus: uniqueBy(state.typeOptions, (item) => item.menuid).length,
  sections: uniqueBy(state.typeOptions, (item) => `${item.menuid}|${item.sectionid}`).length,
  categories: uniqueBy(state.typeOptions, (item) => `${item.sectionid}|${item.categoryid}`).length,
  types: state.typeOptions.length,
  products: state.products.length,
  variants: state.products.reduce((total, product) => total + productVariants(product).length, 0),
});

const buildHierarchyTree = () => {
  const menus = new Map();

  state.typeOptions.forEach((item) => {
    const menuid = item.menuid || "unknown-menu";
    const sectionid = item.sectionid || "unknown-section";
    const categoryid = item.categoryid || "unknown-category";
    const typeid = item.typeid || "unknown-type";

    if (!menus.has(menuid)) {
      menus.set(menuid, { id: menuid, name: item.menuname || "Unnamed Menu", sections: new Map() });
    }

    const menu = menus.get(menuid);
    if (!menu.sections.has(sectionid)) {
      menu.sections.set(sectionid, { id: sectionid, name: item.sectionname || "Unnamed Section", categories: new Map() });
    }

    const section = menu.sections.get(sectionid);
    if (!section.categories.has(categoryid)) {
      section.categories.set(categoryid, { id: categoryid, name: item.categoryname || "Unnamed Category", types: [] });
    }

    const category = section.categories.get(categoryid);
    if (!category.types.some((type) => type.id === typeid)) {
      category.types.push({ id: typeid, name: item.typename || "Unnamed Type", products: [] });
    }
  });

  state.products.forEach((rawProduct) => {
    const product = resolveProductHierarchy(rawProduct);
    const menuid = product.menuid || "unknown-menu";
    const sectionid = product.sectionid || "unknown-section";
    const categoryid = product.categoryid || "unknown-category";
    const typeid = product.typeid || "unknown-type";

    if (!menus.has(menuid)) {
      menus.set(menuid, { id: menuid, name: product.menuname || "Unknown Menu", sections: new Map() });
    }

    const menu = menus.get(menuid);
    if (!menu.sections.has(sectionid)) {
      menu.sections.set(sectionid, { id: sectionid, name: product.sectionname || "Unknown Section", categories: new Map() });
    }

    const section = menu.sections.get(sectionid);
    if (!section.categories.has(categoryid)) {
      section.categories.set(categoryid, { id: categoryid, name: product.categoryname || "Unknown Category", types: [] });
    }

    const category = section.categories.get(categoryid);
    let type = category.types.find((item) => item.id === typeid);
    if (!type) {
      type = { id: typeid, name: product.typename || "Unknown Type", products: [] };
      category.types.push(type);
    }

    type.products.push(product);
  });

  return Array.from(menus.values())
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((menu) => ({
      ...menu,
      sections: Array.from(menu.sections.values())
        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
        .map((section) => ({
          ...section,
          categories: Array.from(section.categories.values())
            .sort((a, b) => String(a.name).localeCompare(String(b.name)))
            .map((category) => ({
              ...category,
              types: category.types
                .map((type) => ({
                  ...type,
                  products: [...type.products].sort((a, b) => String(a.productname || "").localeCompare(String(b.productname || ""))),
                }))
                .sort((a, b) => String(a.name).localeCompare(String(b.name))),
            })),
        })),
    }));
};

const renderTree = () => {
  const container = qs("#hierarchyTree");
  const tree = buildHierarchyTree();
  const stats = hierarchyStats();

  if (!tree.length) {
    container.className = "hierarchy-tree empty";
    container.textContent = "No hierarchy found.";
    return;
  }

  container.className = "hierarchy-tree canvas-tree";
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

const setTreeExpanded = (expanded) => {
  qsa("#hierarchyTree details").forEach((node) => {
    node.open = expanded;
  });
};

const loadHierarchy = async () => {
  const container = qs("#hierarchyTree");
  container.className = "hierarchy-tree empty";
  container.textContent = "Loading hierarchy...";
  const response = await fetch("/api/hierarchy", { headers: { Accept: "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Failed to load hierarchy.");
  state.typeOptions = data.typeOptions || [];
  state.products = data.products || [];
  renderTree();
  resetCanvas();
};

document.addEventListener("DOMContentLoaded", async () => {
  qs("#refreshHierarchyBtn").addEventListener("click", () => loadHierarchy().catch((error) => {
    qs("#hierarchyTree").textContent = error.message;
  }));
  qs("#expandTreeBtn").addEventListener("click", () => setTreeExpanded(true));
  qs("#collapseTreeBtn").addEventListener("click", () => setTreeExpanded(false));
  qs("#zoomOutBtn").addEventListener("click", () => zoomCanvas(-0.1));
  qs("#resetCanvasBtn").addEventListener("click", resetCanvas);
  qs("#zoomInBtn").addEventListener("click", () => zoomCanvas(0.1));
  qs("#closeCanvasBtn").addEventListener("click", () => window.close());
  bindCanvasControls();
  applyCanvasTransform();
  await loadHierarchy().catch((error) => {
    qs("#hierarchyTree").textContent = error.message;
  });
});
