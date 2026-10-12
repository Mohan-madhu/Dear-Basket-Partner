import json
import math
import sys
from pathlib import Path

from openpyxl import load_workbook


REQUIRED_SHEETS = ["Products", "Variants"]
SINGLE_SHEET_NAME = "Grocery Import"


def clean(value):
    if value is None:
        return ""
    return str(value).strip()


def number_or_none(value):
    if value is None or value == "":
        return None
    try:
        parsed = float(value)
        if math.isfinite(parsed):
            if parsed.is_integer():
                return int(parsed)
            return parsed
    except Exception:
        return None
    return None


def bool_number(value, fallback):
    if value is None or value == "":
        return fallback
    text = str(value).strip().lower()
    if text in ["true", "yes", "active"]:
        return 1
    if text in ["false", "no", "inactive"]:
        return 0
    parsed = number_or_none(value)
    return parsed if parsed is not None else fallback


def read_sheet(workbook, name):
    if name not in workbook.sheetnames:
        return []
    sheet = workbook[name]
    headers = [clean(cell.value) for cell in sheet[1]]
    rows = []
    for row in sheet.iter_rows(min_row=2, values_only=True):
        item = {headers[index]: row[index] if index < len(row) else "" for index in range(len(headers))}
        first_value = clean(next(iter(item.values()), ""))
        if not first_value:
            continue
        if first_value.lower().startswith("required:"):
            continue
        rows.append(item)
    return rows


def normalize_product(row):
    return {
        "product_key": clean(row.get("product_key")),
        "productid": clean(row.get("productid")) or None,
        "productname": clean(row.get("productname")),
        "productcode": clean(row.get("productcode")) or None,
        "shortdescription": clean(row.get("shortdescription")),
        "fulldescription": clean(row.get("fulldescription")) or None,
        "isactive": bool_number(row.get("isactive"), 1),
        "isfeatured": bool_number(row.get("isfeatured"), 0),
        "typename": clean(row.get("typename")) or None,
        "typeid": clean(row.get("typeid")) or None,
        "categoryname": clean(row.get("categoryname")) or None,
        "categoryid": clean(row.get("categoryid")) or None,
        "sectionname": clean(row.get("sectionname")) or None,
        "sectionid": clean(row.get("sectionid")) or None,
        "menuname": clean(row.get("menuname")) or "Vegetable & Groceries",
        "menuid": clean(row.get("menuid")) or None,
        "product_image_url": clean(row.get("product_image_url")) or None,
        "rcu": clean(row.get("rcu")) or None,
    }


def normalize_variant(row):
    baseprice = number_or_none(row.get("baseprice"))
    sellingprice = number_or_none(row.get("sellingprice"))
    if baseprice and sellingprice:
        discount = round(((baseprice - sellingprice) / baseprice) * 100)
    else:
        discount = 0

    return {
        "product_key": clean(row.get("product_key")),
        "variant_key": clean(row.get("variant_key")),
        "variantid": clean(row.get("variantid")) or None,
        "variantname": clean(row.get("variantname")),
        "sku": clean(row.get("sku")) or "No SKU",
        "weight": number_or_none(row.get("weight")),
        "weight_unit": clean(row.get("weight_unit") or "kg").lower(),
        "dimensions": clean(row.get("dimensions")) or None,
        "packsize": number_or_none(row.get("packsize")) or 1,
        "baseprice": baseprice,
        "sellingprice": sellingprice,
        "discountpercentage": number_or_none(row.get("discountpercentage")) if number_or_none(row.get("discountpercentage")) is not None else discount,
        "stockquantity": number_or_none(row.get("stockquantity")) if number_or_none(row.get("stockquantity")) is not None else 0,
        "minstocklevel": number_or_none(row.get("minstocklevel")) if number_or_none(row.get("minstocklevel")) is not None else 10,
        "maxorderquantity": number_or_none(row.get("maxorderquantity")) if number_or_none(row.get("maxorderquantity")) is not None else 100,
        "isactive": bool_number(row.get("isactive"), 1),
        "variantimage": clean(row.get("variantimage")) or None,
        "rcu": clean(row.get("rcu")) or None,
    }


def normalize_image(row):
    return {
        "product_key": clean(row.get("product_key")),
        "variant_key": clean(row.get("variant_key")) or None,
        "imageurl": clean(row.get("imageurl")),
        "imagetype": clean(row.get("imagetype")) or "Gallery",
        "sortorder": number_or_none(row.get("sortorder")) if number_or_none(row.get("sortorder")) is not None else 999,
        "isactive": bool_number(row.get("isactive"), 1),
        "rcu": clean(row.get("rcu")) or None,
    }


def normalize_attribute(row):
    return {
        "product_key": clean(row.get("product_key")),
        "variant_key": clean(row.get("variant_key")) or None,
        "attributename": clean(row.get("attributename")),
        "attributevalue": clean(row.get("attributevalue")),
        "displayorder": number_or_none(row.get("displayorder")) if number_or_none(row.get("displayorder")) is not None else 999,
        "rcu": clean(row.get("rcu")) or None,
    }


def slug(value):
    text = clean(value).upper()
    chars = []
    previous_dash = False
    for char in text:
        if char.isalnum():
            chars.append(char)
            previous_dash = False
        elif not previous_dash:
            chars.append("-")
            previous_dash = True
    return "".join(chars).strip("-") or "ITEM"


def product_code_from_name(productname):
    words = [word for word in clean(productname).upper().replace("&", " ").split() if word]
    if not words:
        return "PRODUCT"
    if len(words) == 1:
        return words[0][:10]
    return "".join(word[:3] for word in words)[:18]


def infer_brand(productname):
    words = clean(productname).split()
    return words[0] if words else ""


def infer_product_details(productname, categoryname):
    product = clean(productname)
    category = clean(categoryname) or "Groceries"
    brand = infer_brand(product)
    lower = f"{product} {category}".lower()

    if "masala" in lower or "powder" in lower or "spice" in lower:
        short = f"{product} for everyday cooking and traditional recipes."
        full = (
            f"{product} is a grocery spice product suitable for home cooking. "
            f"Use it to add flavour, colour and aroma to curries, gravies and South Indian dishes. "
            f"Store in a cool, dry place after opening."
        )
        typename = "Masalas"
    else:
        short = f"{product} from {category}."
        full = f"{product} is listed under {category}. Store as per pack instructions."
        typename = category

    attrs = []
    if brand:
      attrs.append(("Brand", brand, 1))
    attrs.extend([
        ("Category", category, 2),
        ("Storage", "Store in a cool, dry place", 3),
    ])

    return short, full, typename, attrs


def parse_single_sheet(workbook, file_path):
    rows = read_sheet(workbook, SINGLE_SHEET_NAME)
    products_by_key = {}
    product_order = []
    variants = []
    attributes = []

    for row_index, row in enumerate(rows, start=2):
        categoryname = clean(row.get("categoryname")) or "Groceries"
        productname = clean(row.get("productname"))
        variantname = clean(row.get("variantname"))
        product_key = f"P-{slug(categoryname)}-{slug(productname)}"

        if product_key not in products_by_key:
            shortdescription, fulldescription, typename, product_attrs = infer_product_details(productname, categoryname)
            product = {
                "product_key": product_key,
                "productid": None,
                "productname": productname,
                "productcode": product_code_from_name(productname),
                "shortdescription": shortdescription,
                "fulldescription": fulldescription,
                "isactive": 1,
                "isfeatured": 0,
                "typename": typename,
                "typeid": None,
                "categoryname": categoryname,
                "categoryid": None,
                "sectionname": "Groceries",
                "sectionid": None,
                "menuname": "Vegetable & Groceries",
                "menuid": None,
                "product_image_url": None,
                "rcu": None,
            }
            products_by_key[product_key] = product
            product_order.append(product)
            for name, value, order in product_attrs:
                attributes.append({
                    "product_key": product_key,
                    "variant_key": None,
                    "attributename": name,
                    "attributevalue": value,
                    "displayorder": order,
                    "rcu": None,
                })

        baseprice = number_or_none(row.get("baseprice"))
        sellingprice = number_or_none(row.get("sellingprice"))
        discount = number_or_none(row.get("discountpercentage"))
        if discount is None and baseprice and sellingprice:
            discount = round(((baseprice - sellingprice) / baseprice) * 100)

        variant_key = f"{product_key}-V-{slug(variantname)}"
        variants.append({
            "product_key": product_key,
            "variant_key": variant_key,
            "variantid": None,
            "variantname": variantname,
            "sku": f"{product_code_from_name(productname)}-{slug(variantname)}"[:40],
            "weight": number_or_none(row.get("weight")),
            "weight_unit": clean(row.get("weight_unit") or "kg").lower(),
            "dimensions": None,
            "packsize": 1,
            "baseprice": baseprice,
            "sellingprice": sellingprice,
            "discountpercentage": discount if discount is not None else 0,
            "stockquantity": number_or_none(row.get("stockquantity")) if number_or_none(row.get("stockquantity")) is not None else 0,
            "minstocklevel": 10,
            "maxorderquantity": 100,
            "isactive": 1,
            "variantimage": None,
            "rcu": None,
            "source_row": row_index,
        })

        if variantname:
            attributes.append({
                "product_key": product_key,
                "variant_key": variant_key,
                "attributename": "Pack Size",
                "attributevalue": variantname,
                "displayorder": 10,
                "rcu": None,
            })

    grouped = []
    for product in product_order:
        product_key = product["product_key"]
        grouped.append({
            **product,
            "variants": [item for item in variants if item["product_key"] == product_key],
            "images": [],
            "attributes": [item for item in attributes if item["product_key"] == product_key and not item["variant_key"]],
        })

    errors = validate(product_order, variants)
    return {
        "filePath": str(file_path),
        "sourceFormat": "single-sheet",
        "products": product_order,
        "variants": variants,
        "images": [],
        "attributes": attributes,
        "grouped": grouped,
        "errors": errors,
        "counts": {
            "products": len(product_order),
            "variants": len(variants),
            "images": 0,
            "attributes": len(attributes),
        },
    }


def validate(products, variants):
    errors = []
    product_keys = {item["product_key"] for item in products}
    for index, product in enumerate(products, start=2):
        if not product["product_key"]:
            errors.append(f"Products row {index}: product_key is required.")
        if not product["productname"]:
            errors.append(f"Products row {index}: productname is required.")
        if not product["shortdescription"]:
            errors.append(f"Products row {index}: shortdescription is required.")
    for index, variant in enumerate(variants, start=2):
        if not variant["product_key"]:
            errors.append(f"Variants row {index}: product_key is required.")
        if variant["product_key"] not in product_keys:
            errors.append(f"Variants row {index}: product_key does not match Products.")
        if not variant["variant_key"]:
            errors.append(f"Variants row {index}: variant_key is required.")
        if not variant["variantname"]:
            errors.append(f"Variants row {index}: variantname is required.")
        if variant["baseprice"] is None:
            errors.append(f"Variants row {index}: baseprice is required.")
        if variant["sellingprice"] is None:
            errors.append(f"Variants row {index}: sellingprice is required.")
    return errors


def main():
    file_path = Path(sys.argv[1])
    workbook = load_workbook(file_path, data_only=True)

    if SINGLE_SHEET_NAME in workbook.sheetnames and not all(sheet in workbook.sheetnames for sheet in REQUIRED_SHEETS):
        print(json.dumps(parse_single_sheet(workbook, file_path), ensure_ascii=False))
        return

    for sheet in REQUIRED_SHEETS:
        if sheet not in workbook.sheetnames:
            raise RuntimeError(f"Missing required sheet: {sheet}")

    products = [normalize_product(row) for row in read_sheet(workbook, "Products")]
    variants = [normalize_variant(row) for row in read_sheet(workbook, "Variants")]
    images = [normalize_image(row) for row in read_sheet(workbook, "ProductImages")]
    images = [item for item in images if item["imageurl"]]
    attributes = [normalize_attribute(row) for row in read_sheet(workbook, "Attributes")]
    attributes = [item for item in attributes if item["attributename"] and item["attributevalue"]]

    grouped = []
    for product in products:
        product_key = product["product_key"]
        grouped.append({
            **product,
            "variants": [item for item in variants if item["product_key"] == product_key],
            "images": [item for item in images if item["product_key"] == product_key and not item["variant_key"]],
            "attributes": [item for item in attributes if item["product_key"] == product_key and not item["variant_key"]],
        })

    payload = {
        "filePath": str(file_path),
        "sourceFormat": "full-template",
        "products": products,
        "variants": variants,
        "images": images,
        "attributes": attributes,
        "grouped": grouped,
        "errors": validate(products, variants),
        "counts": {
            "products": len(products),
            "variants": len(variants),
            "images": len(images),
            "attributes": len(attributes),
        },
    }
    print(json.dumps(payload, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
