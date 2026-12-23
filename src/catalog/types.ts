/** One size of home in a record, with the lowest price published for it. */
export interface Layout { bedrooms: number; price: number | null }

/** Source facts only. A directory building can have multiple unit layouts without a vacancy. */
export interface PropertyRecord {
  id: string;
  title: string;
  address: string;
  city: string;
  /** Province, state or region code. */
  province: string;
  /** ISO 3166 code. Canada when absent. */
  country?: string;
  neighbourhood: string | null;
  kind: string;
  status: 'for-sale' | 'for-rent' | 'housing-directory';
  /** Published asking price. A null price has never been inferred. */
  price: number | null;
  /** ISO 4217 code of the price. Canadian dollars when absent. */
  currency?: string;
  priceQualifier?: 'from';
  pricePeriod: 'sale' | 'month' | null;
  /** Source-confirmed bedroom counts. Zero represents a studio. */
  bedrooms: number[];
  /** Prices by size, where the publisher gives them. Then `price` is the lowest of them. */
  layouts?: Layout[];
  /** What the publisher offers. A waitlist is not a vacancy. Absent when the publisher makes no distinction. */
  availability?: 'available' | 'waitlist';
  /** Set when only households within published income limits can apply. */
  incomeRestricted?: true;
  /** Last day to apply, as an ISO date. */
  applyBy?: string;
  features: string[];
  description: string;
  latitude: number | null;
  longitude: number | null;
  source: string;
  sourceUrl: string;
  /** UTC date this source record was checked. */
  updatedAt: string;
  /** An active offer can only be shown before this UTC timestamp. */
  expiresAt?: string;
  /** A verified photo of this exact property, never a representative image. */
  imageUrl: string | null;
}
