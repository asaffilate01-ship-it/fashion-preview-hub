import type { BagItem } from "./store";
import type { StorefrontProduct } from "./commerce-types";

export function reviewBag(items: BagItem[], catalogue: StorefrontProduct[]) {
  const byReference = new Map(catalogue.map((product) => [product.id, product]));
  for (const product of catalogue) byReference.set(product.sku, product);
  const products = items.map((item) => byReference.get(item.sku ?? ""));
  const quantities = new Map<string, number>();
  const keyFor=(product:StorefrontProduct,size:string)=>product.sizeAvailability?product.sku+"|"+size:product.sku;
  items.forEach((item, index) => {
    const product = products[index];
    if(product){const key=keyFor(product,item.size);quantities.set(key,(quantities.get(key)??0)+item.quantity);}
  });
  return items.map((item, index) => {
    const product = products[index];
    let problem = "";
    if (!product) problem = "This colourway is unavailable. Remove it to continue.";
    else if(product.tracked&&product.sizeAvailability&&(!Object.hasOwn(product.sizeAvailability,item.size)||(product.sizeAvailability[item.size]??0)<(quantities.get(keyFor(product,item.size))??0)))problem="Not enough stock in this size. Choose another size or reduce quantity.";
    else if (product.tracked && product.available <= 0) problem = "Out of stock. Remove this colourway to continue.";
    else if (product.tracked && !product.sizeAvailability && quantities.get(product.sku)! > product.available) {
      problem = `Only ${product.available} available across all sizes. Reduce the quantity in your bag.`;
    }
    return { item, product, problem };
  });
}

export type PurchasedLine = Pick<BagItem, "id" | "quantity">;

export function subtractPurchased(items: BagItem[], purchased: PurchasedLine[]) {
  const paid = new Map(purchased.filter((line) => line && typeof line.id === "string" && Number.isInteger(line.quantity) && line.quantity > 0).map((line) => [line.id, line.quantity]));
  return items.flatMap((item) => {
    const quantity = item.quantity - (paid.get(item.id) ?? 0);
    return quantity > 0 ? [{ ...item, quantity }] : [];
  });
}
