export const unisexTopSizes = [
  ["XS", "84–89", "33–35", "44", "34", "34", "XS", "44", "XS"],
  ["S", "90–95", "35½–37½", "46", "36", "36", "S", "46", "S"],
  ["M", "96–101", "38–40", "48", "38", "38", "M", "48", "M"],
  ["L", "102–107", "40–42", "50", "40", "40", "L", "50", "L"],
  ["XL", "108–113", "42½–44½", "52", "42", "42", "XL", "52", "XL"],
  ["2XL", "114–121", "45–47½", "54–56", "44–46", "44–46", "2XL", "54–56", "2XL"],
  ["3XL", "122–129", "48–51", "58–60", "48–50", "48–50", "3XL", "58–60", "3XL"],
] as const;

export const womenBottomSizes = [
  ["6", "62–64", "86–88", "34", "2", "2", "6", "34", "6"], ["8", "65–67", "89–91", "36", "4", "4", "8", "36", "8"],
  ["10", "68–71", "92–95", "38", "6", "6", "10", "38", "10"], ["12", "72–76", "96–100", "40", "8", "8", "12", "40", "12"],
  ["14", "77–82", "101–106", "42", "10", "10", "14", "42", "14"], ["16", "83–89", "107–113", "44", "12", "12", "16", "44", "16"],
  ["18", "90–94", "114–118", "46", "14", "14", "18", "46", "18"], ["20", "95–98", "119–122", "48", "16", "16", "20", "48", "20"],
  ["22", "99–103", "123–127", "50", "18", "18", "22", "50", "22"], ["24", "104–108", "128–132", "52", "20", "20", "24", "52", "24"],
] as const;

export const menBottomSizes = [
  ["28", "71", "44", "28", "28", "28", "44", "28"], ["30", "76", "46", "30", "30", "30", "46", "30"],
  ["32", "81", "48", "32", "32", "32", "48", "32"], ["34", "86", "50", "34", "34", "34", "50", "34"],
  ["36", "91", "52", "36", "36", "36", "52", "36"], ["38", "97", "54", "38", "38", "38", "54", "38"],
  ["40", "102", "56", "40", "40", "40", "56", "40"], ["42", "107", "58", "42", "42", "42", "58", "42"],
  ["44", "112", "60", "44", "44", "44", "60", "44"],
] as const;

export function sizeMeasurement(size: string) {
  const top = unisexTopSizes.find(([label]) => label === size);
  if (top) return `Chest ${top[1]} cm (${top[2]} in)`;

  const bottom = womenBottomSizes.find(([label]) => `UK ${label}` === size);
  if (bottom) return `Waist ${bottom[1]} cm · Hips ${bottom[2]} cm`;

  const trouser = menBottomSizes.find(([label]) => `${label}R` === size);
  return trouser ? `Waist ${trouser[1]} cm · Inside leg 32 in` : "";
}

export const sizeGuideGroups = [
  { name: "Tops and polos", anchor: "unisex-tops", sizes: unisexTopSizes.map(([size]) => size) },
  { name: "Shorts, skirts and skorts", anchor: "womens-bottoms", sizes: womenBottomSizes.map(([size]) => `UK ${size}`) },
  { name: "Trousers and joggers", anchor: "mens-trousers", sizes: menBottomSizes.map(([size]) => `${size}R`) },
];

export function lookupSizeGuide(input: string) {
  const size = input.trim().toUpperCase().replace(/^UK\s*(\d+)$/, "UK $1");
  const group = sizeGuideGroups.find(({ sizes }) => (sizes as readonly string[]).includes(size));
  if (!group) return undefined;
  return { size, garmentGroup: group.name, bodyMeasurements: sizeMeasurement(size),
    guidePath: `/measurements#${group.anchor}` };
}
