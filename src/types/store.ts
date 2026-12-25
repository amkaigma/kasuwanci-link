import type { Timestamp } from 'firebase/firestore';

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
  imagePosition?: 'center' | 'top';
  artworkVariant: ArtworkVariant;
  accentTone: string;
  secondaryTone: string;
  availability: string;
}

export interface CartItem {
  productId: string;
  name: string;
  category: Exclude<ProductCategory, 'All'> | string;
  price: number;
  size: string;
  quantity: number;
  imageUrl?: string;
  artworkVariant?: ArtworkVariant;
  accentTone?: string;
  secondaryTone?: string;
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

export type PlatformRole = 'super_admin' | 'business_owner' | 'customer';
export type BusinessStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type MembershipRole = 'owner' | 'manager' | 'staff';
export type OrderStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type OpeningStatus = 'open' | 'closed' | 'by_appointment';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role?: PlatformRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BusinessProfile {
  businessId: string;
  tenantId: string;
  slug: string;
  ownerId: string;
  name: string;
  logoUrl?: string;
  logoStoragePath?: string;
  bannerUrl?: string;
  bannerStoragePath?: string;
  description?: string;
  category: string;
  location: string;
  storefrontPhone: string;
  whatsappNumber: string;
  storefrontAddress?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  websiteUrl?: string;
  openingStatus?: OpeningStatus;
  openingHours?: string;
  status: BusinessStatus;
  statusReason?: string;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  isPublished: boolean;
  isFeatured?: boolean;
  featuredOrder?: number;
  featuredAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ShopProfile {
  shopId: string;
  slug: string;
  businessId: string;
  tenantId: string;
  ownerId: string;
  name: string;
  logoUrl?: string;
  logoStoragePath?: string;
  bannerUrl?: string;
  bannerStoragePath?: string;
  description?: string;
  category: string;
  location: string;
  storefrontPhone: string;
  whatsappNumber: string;
  storefrontAddress?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  websiteUrl?: string;
  openingStatus?: OpeningStatus;
  openingHours?: string;
  businessStatus: BusinessStatus;
  isPublished: boolean;
  isPubliclyVisible: boolean;
  isFeatured?: boolean;
  featuredOrder?: number;
  featuredAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BusinessMembership {
  membershipId: string;
  businessId: string;
  tenantId: string;
  uid: string;
  role: MembershipRole;
  status: 'active' | 'revoked';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BusinessProduct {
  productId: string;
  businessId: string;
  tenantId: string;
  ownerId: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  imageUrl?: string;
  imageStoragePath?: string;
  sizes?: string[];
  isAvailable: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderItem {
  productId: string;
  name: string;
  size?: string;
  price: number;
  quantity: number;
}

export interface StoreOrder {
  orderId: string;
  orderNumber: string;
  businessId: string;
  tenantId: string;
  customerName: string;
  customerPhone: string;
  deliveryLocation?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  status: OrderStatus;
  paymentStatus?: 'unpaid_whatsapp';
  idempotencyKey?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TenantCustomer {
  customerId: string;
  businessId: string;
  tenantId: string;
  name: string;
  phone: string;
  deliveryLocation?: string;
  orderCount: number;
  totalSpent: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CategorySubcategory {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface PlatformCategory {
  categoryId: string;
  slug?: string;
  name: string;
  description?: string;
  scope: 'business' | 'product';
  isActive: boolean;
  sortOrder: number;
  subcategories?: CategorySubcategory[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlatformSettings {
  settingKey: string;
  onboardingMode: 'pending_review';
  allowRegistration: boolean;
  supportWhatsApp?: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface MarketplaceProductIndex {
  indexId: string;
  productId: string;
  businessId: string;
  tenantId: string;
  shopSlug: string;
  shopName: string;
  shopLocation: string;
  shopCategory: string;
  name: string;
  nameLower: string;
  description?: string;
  price: number;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  imageUrl?: string;
  sizes?: string[];
  isAvailable: boolean;
  isPubliclyVisible: boolean;
  searchKeywords: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
