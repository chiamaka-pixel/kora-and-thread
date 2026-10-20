import { CURRENCY } from "./config";

export function formatPrice(priceString: string): string {
  const price = Number.parseFloat(priceString);
  if (Number.isNaN(price)) return `${CURRENCY.symbol}0`;

  return new Intl.NumberFormat(CURRENCY.locale, {
    style: "currency",
    currency: CURRENCY.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

export function formatPriceWithDecimals(priceString: string): string {
  const price = Number.parseFloat(priceString);
  if (Number.isNaN(price)) return `${CURRENCY.symbol}0.00`;

  return new Intl.NumberFormat(CURRENCY.locale, {
    style: "currency",
    currency: CURRENCY.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat(CURRENCY.locale).format(num);
}

export function parsePrice(priceString: string): number {
  return Number.parseFloat(priceString) || 0;
}