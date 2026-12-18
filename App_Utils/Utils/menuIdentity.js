// Menu identity is derived from backend-owned menu configuration, not a menu
// row's transid.  Menu IDs are data and may differ between environments.
export const MENU_KIND = {
  DAILY_MILK: "daily_milk",
  DEAR_KITCHEN: "dear_kitchen",
  GROCERY: "grocery",
};

const normalize = (value) => String(value || "").trim().toLowerCase();

export const getMenuKind = (menu) => {
  if (!menu) return null;

  const name = normalize(menu.name || menu.menuname);
  const icon = normalize(menu.icon);

  if (name === "daily milk" || name === "dear milk" || name.includes("daily milk")) {
    return MENU_KIND.DAILY_MILK;
  }

  if (
    name === "dear foodie" ||
    name === "dear kitchen" ||
    name.includes("dear foodie") ||
    name.includes("dear kitchen")
  ) {
    return MENU_KIND.DEAR_KITCHEN;
  }

  if (icon === "water") return MENU_KIND.DAILY_MILK;
  if (icon === "fast-food") return MENU_KIND.DEAR_KITCHEN;

  return MENU_KIND.GROCERY;
};
