export interface ProductPrice {
  priceAmount: number;
  priceCurrency: 'IRR';
}

const PRODUCT_PRICE = /^(0|[1-9][0-9]{0,14}) IRR$/;

export function parseProductPrice(value: string | null): ProductPrice | null {
  if (!value || !PRODUCT_PRICE.test(value)) return null;
  const priceAmount = Number(value.slice(0, -4));
  return Number.isSafeInteger(priceAmount) && priceAmount >= 0
    ? { priceAmount, priceCurrency: 'IRR' }
    : null;
}

// A zero display value signals a missing price. Publishing and ordering require a positive price.
export function catalogPrice(value: string | null): ProductPrice {
  return parseProductPrice(value) ?? { priceAmount: 0, priceCurrency: 'IRR' };
}
