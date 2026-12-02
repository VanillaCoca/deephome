/** Source facts only. A directory building can have multiple unit layouts without a vacancy. */
export interface PropertyRecord {
  id: string;
  title: string;
  address: string;
  city: string;
  province: string;
  neighbourhood: string | null;
  kind: string;
  status: 'for-sale' | 'for-rent' | 'housing-directory';
  /** Published asking price in CAD. A null price has never been inferred. */
  price: number | null;
  priceQualifier?: 'from';
  pricePeriod: 'sale' | 'month' | null;
  /** Source-confirmed bedroom counts. Zero represents a studio. */
  bedrooms: number[];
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
