import type { CategorySubcategory } from '../types/store';

export interface DefaultCategoryDefinition {
  categoryId: string;
  slug: string;
  name: string;
  description: string;
  scope: 'product';
  isActive: boolean;
  sortOrder: number;
  featuredOnHome: boolean;
  subcategories: CategorySubcategory[];
}

export const DEFAULT_PRODUCT_CATEGORIES: DefaultCategoryDefinition[] = [
  {
    categoryId: 'fashion-clothing',
    slug: 'fashion-clothing',
    name: 'Fashion & Clothing',
    description:
      'Traditional Nigerian attire, tailored menswear, women’s styles, children’s outfits, and everyday apparel from trusted local boutiques.',
    scope: 'product',
    isActive: true,
    sortOrder: 10,
    featuredOnHome: true,
    subcategories: [
      { id: 'mens-clothing', name: "Men's Clothing", isActive: true, sortOrder: 10 },
      { id: 'womens-clothing', name: "Women's Clothing", isActive: true, sortOrder: 20 },
      { id: 'traditional-wear', name: 'Traditional Wear', isActive: true, sortOrder: 30 },
      { id: 'agbada', name: 'Agbada', isActive: true, sortOrder: 40 },
      { id: 'kaftans', name: 'Kaftans', isActive: true, sortOrder: 50 },
      { id: 'childrens-clothing', name: "Children's Clothing", isActive: true, sortOrder: 60 },
      { id: 'fashion-accessories', name: 'Accessories', isActive: true, sortOrder: 70 },
    ],
  },
  {
    categoryId: 'electronics',
    slug: 'electronics',
    name: 'Electronics',
    description:
      'Laptops, televisions, audio systems, computing hardware, and dependable everyday electronics from verified sellers.',
    scope: 'product',
    isActive: true,
    sortOrder: 20,
    featuredOnHome: true,
    subcategories: [
      { id: 'smartphones', name: 'Smartphones', isActive: true, sortOrder: 10 },
      { id: 'laptops', name: 'Laptops', isActive: true, sortOrder: 20 },
      { id: 'televisions', name: 'Televisions', isActive: true, sortOrder: 30 },
      { id: 'audio-devices', name: 'Audio Devices', isActive: true, sortOrder: 40 },
      { id: 'computer-accessories', name: 'Computer Accessories', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'food-groceries',
    slug: 'food-groceries',
    name: 'Food & Groceries',
    description:
      'Fresh market produce, Nigerian pantry staples, wholesome grains, beverages, and local food specialties.',
    scope: 'product',
    isActive: true,
    sortOrder: 30,
    featuredOnHome: true,
    subcategories: [
      { id: 'fresh-food', name: 'Fresh Food', isActive: true, sortOrder: 10 },
      { id: 'packaged-food', name: 'Packaged Food', isActive: true, sortOrder: 20 },
      { id: 'grains', name: 'Grains', isActive: true, sortOrder: 30 },
      { id: 'drinks', name: 'Drinks', isActive: true, sortOrder: 40 },
      { id: 'local-food-products', name: 'Local Food Products', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'beauty-personal-care',
    slug: 'beauty-personal-care',
    name: 'Beauty & Personal Care',
    description:
      'Skincare formulas, haircare essentials, fragrances, cosmetics, and everyday grooming products.',
    scope: 'product',
    isActive: true,
    sortOrder: 40,
    featuredOnHome: true,
    subcategories: [
      { id: 'skincare', name: 'Skincare', isActive: true, sortOrder: 10 },
      { id: 'haircare', name: 'Haircare', isActive: true, sortOrder: 20 },
      { id: 'cosmetics', name: 'Cosmetics', isActive: true, sortOrder: 30 },
      { id: 'perfumes', name: 'Perfumes', isActive: true, sortOrder: 40 },
      { id: 'personal-care', name: 'Personal Care', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'home-living',
    slug: 'home-living',
    name: 'Home & Living',
    description:
      'Quality furniture, durable kitchenware, refined decor, bedding sets, and practical household appliances.',
    scope: 'product',
    isActive: true,
    sortOrder: 50,
    featuredOnHome: true,
    subcategories: [
      { id: 'furniture', name: 'Furniture', isActive: true, sortOrder: 10 },
      { id: 'kitchenware', name: 'Kitchenware', isActive: true, sortOrder: 20 },
      { id: 'home-decoration', name: 'Home Decoration', isActive: true, sortOrder: 30 },
      { id: 'bedding', name: 'Bedding', isActive: true, sortOrder: 40 },
      { id: 'household-appliances', name: 'Household Appliances', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'phones-accessories',
    slug: 'phones-accessories',
    name: 'Phones & Accessories',
    description:
      'Mobile handsets, protective cases, fast chargers, power banks, earbuds, and everyday mobile essentials.',
    scope: 'product',
    isActive: true,
    sortOrder: 60,
    featuredOnHome: true,
    subcategories: [
      { id: 'mobile-phones', name: 'Mobile Phones', isActive: true, sortOrder: 10 },
      { id: 'phone-cases', name: 'Cases & Covers', isActive: true, sortOrder: 20 },
      { id: 'chargers-cables', name: 'Chargers & Cables', isActive: true, sortOrder: 30 },
      { id: 'power-banks', name: 'Power Banks', isActive: true, sortOrder: 40 },
      { id: 'earbuds-headsets', name: 'Earbuds & Headsets', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'shoes-bags',
    slug: 'shoes-bags',
    name: 'Shoes & Bags',
    description:
      'Handcrafted leather footwear, sneakers, sandals, structured handbags, totes, and travel luggage.',
    scope: 'product',
    isActive: true,
    sortOrder: 70,
    featuredOnHome: false,
    subcategories: [
      { id: 'mens-shoes', name: "Men's Shoes", isActive: true, sortOrder: 10 },
      { id: 'womens-shoes', name: "Women's Shoes", isActive: true, sortOrder: 20 },
      { id: 'sandals-slippers', name: 'Sandals & Slippers', isActive: true, sortOrder: 30 },
      { id: 'handbags-totes', name: 'Handbags & Totes', isActive: true, sortOrder: 40 },
      { id: 'backpacks-luggage', name: 'Backpacks & Luggage', isActive: true, sortOrder: 50 },
    ],
  },
  {
    categoryId: 'sports-fitness',
    slug: 'sports-fitness',
    name: 'Sports & Fitness',
    description:
      'Activewear, gym gear, football equipment, outdoor essentials, and home workout accessories.',
    scope: 'product',
    isActive: true,
    sortOrder: 80,
    featuredOnHome: false,
    subcategories: [
      { id: 'activewear', name: 'Activewear', isActive: true, sortOrder: 10 },
      { id: 'gym-equipment', name: 'Gym Equipment', isActive: true, sortOrder: 20 },
      { id: 'team-sports', name: 'Team Sports', isActive: true, sortOrder: 30 },
      { id: 'outdoor-gear', name: 'Outdoor Gear', isActive: true, sortOrder: 40 },
    ],
  },
  {
    categoryId: 'health-wellness',
    slug: 'health-wellness',
    name: 'Health & Wellness',
    description:
      'Nutritional supplements, herbal remedies, everyday wellness essentials, and home health aids.',
    scope: 'product',
    isActive: true,
    sortOrder: 90,
    featuredOnHome: false,
    subcategories: [
      { id: 'vitamins-supplements', name: 'Vitamins & Supplements', isActive: true, sortOrder: 10 },
      { id: 'herbal-natural', name: 'Herbal & Natural', isActive: true, sortOrder: 20 },
      { id: 'wellness-devices', name: 'Wellness Devices', isActive: true, sortOrder: 30 },
      { id: 'first-aid', name: 'First Aid Essentials', isActive: true, sortOrder: 40 },
    ],
  },
  {
    categoryId: 'books-stationery',
    slug: 'books-stationery',
    name: 'Books & Stationery',
    description:
      'Educational textbooks, literature, notebooks, office supplies, and creative study materials.',
    scope: 'product',
    isActive: true,
    sortOrder: 100,
    featuredOnHome: false,
    subcategories: [
      { id: 'books', name: 'Books', isActive: true, sortOrder: 10 },
      { id: 'notebooks-paper', name: 'Notebooks & Paper', isActive: true, sortOrder: 20 },
      { id: 'office-supplies', name: 'Office Supplies', isActive: true, sortOrder: 30 },
      { id: 'school-supplies', name: 'School Supplies', isActive: true, sortOrder: 40 },
    ],
  },
  {
    categoryId: 'automotive',
    slug: 'automotive',
    name: 'Automotive',
    description:
      'Replacement parts, car care supplies, interior accessories, lubricants, and motorcycle essentials.',
    scope: 'product',
    isActive: true,
    sortOrder: 110,
    featuredOnHome: false,
    subcategories: [
      { id: 'car-accessories', name: 'Car Accessories', isActive: true, sortOrder: 10 },
      { id: 'car-care', name: 'Car Care & Oils', isActive: true, sortOrder: 20 },
      { id: 'spare-parts', name: 'Spare Parts', isActive: true, sortOrder: 30 },
      { id: 'motorcycle-gear', name: 'Motorcycle Gear', isActive: true, sortOrder: 40 },
    ],
  },
  {
    categoryId: 'other-products',
    slug: 'other-products',
    name: 'Other Products',
    description:
      'Specialty crafts, gift sets, event supplies, and unique items from approved Kasuwanci Link merchants.',
    scope: 'product',
    isActive: true,
    sortOrder: 120,
    featuredOnHome: false,
    subcategories: [
      { id: 'gifts-crafts', name: 'Gifts & Crafts', isActive: true, sortOrder: 10 },
      { id: 'event-supplies', name: 'Event Supplies', isActive: true, sortOrder: 20 },
      { id: 'general-merchandise', name: 'General Merchandise', isActive: true, sortOrder: 30 },
    ],
  },
];

export const FEATURED_HOME_CATEGORY_IDS = DEFAULT_PRODUCT_CATEGORIES.filter(
  (c) => c.featuredOnHome
).map((c) => c.categoryId);
