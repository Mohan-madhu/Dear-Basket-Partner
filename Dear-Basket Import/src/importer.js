const path = require("path");

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toKg = (weight, unit) => {
  const value = Number(weight || 0);
  if (!Number.isFinite(value)) return 0;
  return String(unit || "").toLowerCase() === "g" ? value / 1000 : value;
};

const firstRecord = (response) => {
  if (Array.isArray(response)) return response[0] || null;
  if (Array.isArray(response?.Response)) return response.Response[0] || null;
  return response?.product || response?.variant || response || null;
};

const extractProductId = (response) =>
  firstRecord(response)?.productid ||
  firstRecord(response)?.ProductId ||
  firstRecord(response)?.id ||
  null;

const extractId = (response) =>
  firstRecord(response)?.transid ||
  firstRecord(response)?.id ||
  firstRecord(response)?.sectionid ||
  firstRecord(response)?.categoryid ||
  firstRecord(response)?.typeid ||
  firstRecord(response)?.insertedId ||
  firstRecord(response)?.InsertedId ||
  null;

const extractVariant = (response) => response?.variant || firstRecord(response);

const safeUpload = async (client, imageUrl, uploadPath, logs) => {
  try {
    if (!imageUrl) return null;
    if (imageUrl.startsWith("~/")) return imageUrl;
    return await client.uploadRemoteImage(imageUrl, uploadPath);
  } catch (error) {
    logs.push({ level: "warn", message: `Image upload failed: ${error.message}`, imageUrl });
    return imageUrl;
  }
};

const uniqueImageUrls = (items) => {
  const seen = new Set();
  const result = [];
  items.filter(Boolean).forEach((item) => {
    const key = String(item).trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(key);
  });
  return result;
};

const isNotFound = (error) => error?.response?.status === 404 || error?.status === 404;

const safePostAttribute = async (client, payload, logs) => {
  try {
    await client.post("ProductAttributes", payload);
    return true;
  } catch (error) {
    if (isNotFound(error)) {
      logs.push({
        level: "warn",
        message: `Skipped attribute because ProductAttributes API is not available: ${payload.attributename}`,
      });
      return false;
    }
    throw error;
  }
};

const responseRows = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.Response)) return response.Response;
  if (Array.isArray(response?.recordset)) return response.recordset;
  return [];
};

const buildExistingProductMap = async (client) => {
  try {
    const response = await client.get("Products_new");
    const products = responseRows(response);
    return new Map(
      products
        .filter((product) => product?.productname)
        .map((product) => [normalizeName(product.productname), product])
    );
  } catch {
    return new Map();
  }
};

const existingVariantByName = (product, variantName) => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const normalized = normalizeName(variantName);
  return variants.find((variant) => normalizeName(variant.variantname) === normalized) || null;
};

const flattenTypeOptions = async (client) => {
  const [menusResponse, typesResponse] = await Promise.all([
    client.get("MenuSectionCategory"),
    client.get("Type"),
  ]);
  const menus = responseRows(menusResponse);
  const types = responseRows(typesResponse);

  return {
    menus,
    types: types.map((type) => ({
      typeid: type.transid || type.typeid,
      typename: type.name || type.typename,
      categoryid: type.categoryid,
      categoryname: type.categoryname,
      sectionid: type.sectionid,
      sectionname: type.sectionname,
      menuid: type.menuid,
      menuname: type.menuname,
    })),
  };
};

const findMenu = (menus, nameOrId) => {
  const normalized = normalizeName(nameOrId);
  return menus.find((menu) =>
    String(menu.transid || menu.id || "") === String(nameOrId || "") ||
    normalizeName(menu.name || menu.menuname) === normalized
  );
};

const findSection = (menus, menuid, sectionNameOrId) => {
  const normalized = normalizeName(sectionNameOrId);
  const menu = menus.find((item) => String(item.transid || item.id || "") === String(menuid || ""));
  const sections = Array.isArray(menu?.sections) ? menu.sections : [];
  return sections.find((section) =>
    String(section.transid || section.sectionid || section.id || "") === String(sectionNameOrId || "") ||
    normalizeName(section.name || section.sectionname) === normalized
  );
};

const findCategory = (menus, sectionid, categoryNameOrId) => {
  const normalized = normalizeName(categoryNameOrId);
  for (const menu of menus) {
    for (const section of Array.isArray(menu.sections) ? menu.sections : []) {
      if (String(section.transid || section.sectionid || section.id || "") !== String(sectionid || "")) continue;
      const categories = Array.isArray(section.categories) ? section.categories : [];
      const found = categories.find((category) =>
        String(category.transid || category.categoryid || category.id || "") === String(categoryNameOrId || "") ||
        normalizeName(category.name || category.categoryname) === normalized
      );
      if (found) return found;
    }
  }
  return null;
};

const findType = (types, categoryid, typeNameOrId) => {
  const normalized = normalizeName(typeNameOrId);
  return types.find((type) =>
    String(type.categoryid || "") === String(categoryid || "") &&
    (
      String(type.typeid || type.transid || "") === String(typeNameOrId || "") ||
      normalizeName(type.typename || type.name) === normalized
    )
  );
};

const ensureHierarchy = async ({ client, product, hierarchy, defaultAdminUser, logs }) => {
  const desired = {
    menuid: hierarchy.menuid || product.menuid,
    menuname: hierarchy.menuname || product.menuname || "Vegetable & Groceries",
    sectionid: hierarchy.sectionid || product.sectionid,
    sectionname: hierarchy.sectionname || product.sectionname || "Groceries",
    categoryid: hierarchy.categoryid || product.categoryid,
    categoryname: hierarchy.categoryname || product.categoryname || "Groceries",
    typeid: hierarchy.typeid || product.typeid,
    typename: hierarchy.typename || product.typename || product.categoryname || "Groceries",
  };

  let { menus, types } = await flattenTypeOptions(client);

  let menu = findMenu(menus, desired.menuid || desired.menuname);
  if (!menu) {
    const response = await client.post("Menu", {
      name: desired.menuname,
      icon: "shopping-bag",
      image: "No File Uploaded",
      startcolor: "#0f8a4b",
      endcolor: "#14532d",
      rcu: defaultAdminUser,
    });
    desired.menuid = extractId(response);
    logs.push({ level: "success", message: `Created menu: ${desired.menuname}` });
    ({ menus, types } = await flattenTypeOptions(client));
    menu = findMenu(menus, desired.menuid || desired.menuname);
  }

  desired.menuid = menu?.transid || menu?.id || desired.menuid;
  desired.menuname = menu?.name || menu?.menuname || desired.menuname;

  let section = findSection(menus, desired.menuid, desired.sectionid || desired.sectionname);
  if (!section) {
    const response = await client.post("Section", {
      name: desired.sectionname,
      image: "#ffffff",
      menuname: desired.menuname,
      menuid: desired.menuid,
      rcu: defaultAdminUser,
    });
    desired.sectionid = extractId(response);
    logs.push({ level: "success", message: `Created section: ${desired.menuname} / ${desired.sectionname}` });
    ({ menus, types } = await flattenTypeOptions(client));
    section = findSection(menus, desired.menuid, desired.sectionid || desired.sectionname);
  }

  desired.sectionid = section?.transid || section?.sectionid || section?.id || desired.sectionid;
  desired.sectionname = section?.name || section?.sectionname || desired.sectionname;

  let category = findCategory(menus, desired.sectionid, desired.categoryid || desired.categoryname);
  if (!category) {
    const response = await client.post("Category", {
      name: desired.categoryname,
      image: "No File Uploaded",
      sectionid: desired.sectionid,
      sectionname: desired.sectionname,
      menuid: desired.menuid,
      menuname: desired.menuname,
      rcu: defaultAdminUser,
    });
    desired.categoryid = extractId(response);
    logs.push({ level: "success", message: `Created category: ${desired.sectionname} / ${desired.categoryname}` });
    ({ menus, types } = await flattenTypeOptions(client));
    category = findCategory(menus, desired.sectionid, desired.categoryid || desired.categoryname);
  }

  desired.categoryid = category?.transid || category?.categoryid || category?.id || desired.categoryid;
  desired.categoryname = category?.name || category?.categoryname || desired.categoryname;

  let type = findType(types, desired.categoryid, desired.typeid || desired.typename);
  if (!type) {
    const response = await client.post("Type", {
      name: desired.typename,
      image: "No File Uploaded",
      categoryname: desired.categoryname,
      categoryid: desired.categoryid,
      sectionid: desired.sectionid,
      sectionname: desired.sectionname,
      menuid: desired.menuid,
      menuname: desired.menuname,
      rcu: defaultAdminUser,
    });
    desired.typeid = extractId(response);
    logs.push({ level: "success", message: `Created type: ${desired.categoryname} / ${desired.typename}` });
    ({ types } = await flattenTypeOptions(client));
    type = findType(types, desired.categoryid, desired.typeid || desired.typename);
  }

  desired.typeid = type?.typeid || type?.transid || desired.typeid;
  desired.typename = type?.typename || type?.name || desired.typename;

  if (!desired.menuid || !desired.sectionid || !desired.categoryid || !desired.typeid) {
    throw new Error(`Hierarchy IDs are incomplete for ${product.productname}. Check Menu/Section/Category/Type API responses.`);
  }

  return desired;
};

const importSelection = async ({
  client,
  workbook,
  selections,
  researchImages,
  hierarchyAssignments,
  selectedVariantKeys,
  includeExistingProducts,
  defaultAdminUser,
  onLog,
}) => {
  const logs = [];
  const addLog = (entry) => {
    logs.push(entry);
    if (typeof onLog === "function") onLog(entry);
  };
  const imported = [];
  const selectedSet = new Set(selectedVariantKeys || []);
  const hierarchyByProduct = hierarchyAssignments || {};
  const researchedImagesByVariant = researchImages || {};
  const existingProductsByName = await buildExistingProductMap(client);

  for (const product of workbook.grouped) {
    const selectedProductVariants = product.variants.filter((variant) =>
      selectedSet.size === 0 || selectedSet.has(variant.variant_key)
    );

    if (!selectedProductVariants.length) {
      addLog({ level: "info", message: `Skipped product with no selected variants: ${product.productname}` });
      continue;
    }

    const backendExistingProduct = existingProductsByName.get(normalizeName(product.productname)) || null;
    const productIsExisting = Boolean(product.existingProductId || product.productid || backendExistingProduct);
    const allSelectedVariantsAlreadyExist = selectedProductVariants.every((variant) =>
      variant.importStatus === "existing-variant" || existingVariantByName(backendExistingProduct, variant.variantname)
    );

    if (productIsExisting && !includeExistingProducts && allSelectedVariantsAlreadyExist) {
      addLog({ level: "info", message: `Skipped existing product: ${product.productname}` });
      continue;
    }

    const productMainSelection =
      selectedProductVariants.map((variant) => selections[variant.variant_key]).find(Boolean) ||
      product.product_image_url ||
      product.images[0]?.imageurl ||
      null;
    const productImageUrl = await safeUpload(client, productMainSelection, "Product Images", logs);
    const hierarchy = await ensureHierarchy({
      client,
      product,
      hierarchy: hierarchyByProduct[product.product_key] || {},
      defaultAdminUser,
      logs: { push: addLog },
    });

    const productForPayload = {
      ...product,
      typename: hierarchy.typename || product.typename,
      typeid: hierarchy.typeid || product.typeid,
      categoryname: hierarchy.categoryname || product.categoryname,
      categoryid: hierarchy.categoryid || product.categoryid,
      sectionname: hierarchy.sectionname || product.sectionname,
      sectionid: hierarchy.sectionid || product.sectionid,
      menuname: hierarchy.menuname || product.menuname,
      menuid: hierarchy.menuid || product.menuid,
    };

    let productId = product.existingProductId || product.productid || backendExistingProduct?.productid;

    if (!productId) {
      const payload = {
        productid: null,
        productname: productForPayload.productname,
        productcode: productForPayload.productcode,
        shortdescription: productForPayload.shortdescription,
        fulldescription: productForPayload.fulldescription,
        isactive: productForPayload.isactive,
        isfeatured: productForPayload.isfeatured,
        typename: productForPayload.typename,
        typeid: productForPayload.typeid,
        categoryname: productForPayload.categoryname,
        categoryid: productForPayload.categoryid,
        sectionname: productForPayload.sectionname,
        sectionid: productForPayload.sectionid,
        menuname: productForPayload.menuname,
        menuid: productForPayload.menuid,
        imageurl: productImageUrl || "No Image Uploaded",
        rcu: productForPayload.rcu || defaultAdminUser,
        luu: productForPayload.rcu || defaultAdminUser,
      };

      const productResponse = await client.post("Products_new", payload);
      productId = extractProductId(productResponse);
      if (!productId) throw new Error(`Product created but productid was not returned for ${product.productname}`);
      addLog({ level: "success", message: `Created product: ${product.productname}`, productId });
    } else {
      addLog({ level: "info", message: `Using existing product: ${product.productname}`, productId });
    }

    for (const variant of selectedProductVariants) {
      const backendExistingVariant = existingVariantByName(backendExistingProduct, variant.variantname);
      if (variant.importStatus === "existing-variant" || backendExistingVariant) {
        addLog({ level: "info", message: `Skipped existing variant: ${product.productname} / ${variant.variantname}` });
        continue;
      }

      const selectedImage = selections[variant.variant_key] || variant.variantimage || null;
      const variantImageUrl = await safeUpload(client, selectedImage, "ProductVariant", logs);
      const variantPayload = {
        productid: productId,
        variantname: variant.variantname,
        sku: variant.sku,
        weight: toKg(variant.weight, variant.weight_unit),
        dimensions: variant.dimensions,
        packsize: variant.packsize,
        baseprice: variant.baseprice,
        sellingprice: variant.sellingprice,
        discountpercentage: variant.discountpercentage,
        stockquantity: variant.stockquantity,
        minstocklevel: variant.minstocklevel,
        maxorderquantity: variant.maxorderquantity,
        isactive: variant.isactive,
        variantimage: variantImageUrl,
        rcu: variant.rcu || product.rcu || defaultAdminUser,
      };

      const variantResponse = await client.post("ProductVariant", variantPayload);
      const createdVariant = extractVariant(variantResponse);
      const variantId = createdVariant?.variantid;
      if (!variantId) throw new Error(`Variant created but variantid was not returned for ${product.productname} / ${variant.variantname}`);

      addLog({ level: "success", message: `Created variant: ${product.productname} / ${variant.variantname}`, variantId });

      const extraImageUrls = uniqueImageUrls([
        ...(researchedImagesByVariant[variant.variant_key] || []),
        ...workbook.images
          .filter((image) => image.product_key === product.product_key && image.variant_key === variant.variant_key)
          .map((image) => image.imageurl),
      ]).filter((imageUrl) => imageUrl !== selectedImage && imageUrl !== variantImageUrl);
      const galleryImageUrls = uniqueImageUrls([variantImageUrl, ...extraImageUrls]);

      for (let i = 0; i < galleryImageUrls.length; i += 1) {
        const imagePath = i === 0
          ? variantImageUrl
          : await safeUpload(client, galleryImageUrls[i], "ProductVariant", logs);
        if (!imagePath) continue;
        await client.post("ProductImages", {
          productid: productId,
          variantid: variantId,
          imageurl: imagePath,
          imagetype: i === 0 ? "Main" : "Gallery",
          sortorder: i,
          isactive: 1,
          rcu: variant.rcu || product.rcu || defaultAdminUser,
        });
      }
      addLog({
        level: "info",
        message: `Uploaded ${Math.max(galleryImageUrls.length - 1, 0)} gallery images: ${product.productname} / ${variant.variantname}`,
        variantId,
      });

      const attrs = [
        ...product.attributes,
        ...workbook.attributes.filter((attr) => attr.product_key === product.product_key && attr.variant_key === variant.variant_key),
      ];

      for (const attr of attrs) {
        await safePostAttribute(client, {
          productid: productId,
          variantid: variantId,
          attributename: attr.attributename,
          attributevalue: attr.attributevalue,
          displayorder: attr.displayorder,
          rcu: attr.rcu || variant.rcu || product.rcu || defaultAdminUser,
        }, logs);
      }

      imported.push({ productid: productId, variantid: variantId, productname: product.productname, variantname: variant.variantname });
    }
  }

  return { imported, logs };
};

module.exports = { importSelection };
