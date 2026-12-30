export const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0);
export const roundMoney = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const webLink = (url) => (/^https?:\/\//i.test(url || '') ? url : '');

// The database has no "featured" or "offer" field, so Admin marks dishes with these words in the dietary labels box.
const FEATURED = /^(featured|chef[’']?s special)$/i;
const OFFER = /^(offer|special|today[’']?s special)$/i;
export const isFeatured = (item) => item.dietaryLabels.some((l) => FEATURED.test(l));
export const isOffer = (item) => item.offerPercent > 0 || item.dietaryLabels.some((l) => OFFER.test(l));
export const dietLabels = (item) => item.dietaryLabels.filter((l) => !FEATURED.test(l) && !OFFER.test(l));
