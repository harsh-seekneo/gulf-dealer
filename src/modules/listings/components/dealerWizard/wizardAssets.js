const assetBase = (import.meta.env.VITE_UI_ASSET_BASE_URL || "https://gulfincart.s3.ap-south-1.amazonaws.com").replace(/\/$/, "");
export const uiAsset = (path) => assetBase + "/ui/" + path;
export const slug = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const categoryFiles = {
  CAR: "cars.webp", COMMERCIAL: "commercial-vehicle.webp", HEAVY_EQUIPMENT: "heavy-equipment.webp",
  MOTORBIKE: "bike.webp", BUGGY: "buggy.webp", CARAVAN: "carvaan.webp", SPECIAL_NUMBER: "special_number.webp",
};
export const categoryImage = (type) => categoryFiles[type] ? uiAsset("home/categories/" + categoryFiles[type]) : "";
const fuel = new Set(["diesel", "petrol", "electric", "hybrid", "plug-in-hybrid", "cng", "lng"]);
const bodies = new Set(["chassis-cab", "convertible", "coupe", "crossover", "fastback", "hatchback", "liftback", "minivan", "mvp", "pickup", "roadster", "sedan", "suv", "targa", "van", "waggon"]);
const aliases = { wagon: "waggon", mpv: "mvp", "station-wagon": "waggon" };
export function pickerImage(field, label) {
  const token = slug(label);
  if (field === "fuel-type" && fuel.has(token)) return uiAsset("search/fuel-type/" + token + ".webp");
  const body = aliases[token] || token;
  return field === "body-type" && bodies.has(body) ? uiAsset("search/body-type/" + body + ".webp") : "";
}
const palette = {
  black: "#000000", white: "#ffffff", silver: "#aeaeae", brown: "#694a49", magenta: "#a60098",
  cyan: "#24bfc1", lime: "#91bf13", red: "#d12929", yellow: "#ffd500", blue: "#0b5d99",
  green: "#0d6b4e", navy: "#1715a8", purple: "#6913c1",
};
export const wizardSwatch = (label, fallback) => slug(label) === "other"
  ? "conic-gradient(#ffea00,#ff3e00,#fa00cf,#5d00ff,#008cff,#00ecc8,#33ed00,#ffea00)"
  : palette[slug(label)] || fallback;
