export type ProductCategory =
  | 'All'
  | 'Kaftans & Agbada'
  | "Women's Wear"
  | 'Footwear & Bags'
  | 'Caps & Accessories';

export type ArtworkVariant =
  | 'photo'
  | 'adire-boubou'
  | 'suede-slippers'
  | 'zanna-cap'
  | 'linen-set'
  | 'leather-sandals'
  | 'silk-scarf'
  | 'brass-cuff';

export interface Product {
  id: string;
  name: string;
  category: Exclude<ProductCategory, 'All'>;
  price: number;
  shortDescription: string;
  fullDescription: string;
  fabricNote: string;
  sizes: string[];
  imageUrl?: string;
  artworkVariant: ArtworkVariant;
  accentTone: string;
  secondaryTone: string;
  availability: string;
}

export interface CartItem {
  productId: string;
  name: string;
  category: Exclude<ProductCategory, 'All'>;
  price: number;
  size: string;
  quantity: number;
  imageUrl?: string;
  artworkVariant: ArtworkVariant;
  accentTone: string;
  secondaryTone: string;
}

export interface ServiceOffering {
  number: string;
  title: string;
  summary: string;
  deliverables: string[];
  formOptionValue: string;
  featured?: boolean;
}

export interface PricingTier {
  id: string;
  name: string;
  priceLabel: string;
  pricePrefix?: string;
  summary: string;
  features: string[];
  recommended?: boolean;
  ctaLabel: string;
  formOptionValue: string;
}
