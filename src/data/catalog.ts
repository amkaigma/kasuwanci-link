import type { PricingTier, Product, ServiceOffering } from '../types/store';
import heroStorefrontImg from '../assets/images/hero_storefront_yola_1796997843724.jpg';
import kaftanForestImg from '../assets/images/zaria_forest_kaftan_clean_1798130883066.jpg';
import ankaraDressImg from '../assets/images/ankara_wrap_dress_clean_1798130883524.jpg';
import agbadaGoldImg from '../assets/images/lamido_ivory_agbada_model_1798130884619.jpg';
import leatherBagImg from '../assets/images/jimeta_leather_tote_clean_1798130883217.jpg';
import asoOkeCapImg from '../assets/images/aso_oke_kufi_clean_1798130884057.jpg';
import adireBoubouImg from '../assets/images/adire_boubou_model_1798130323746.jpg';
import suedeHalfShoeImg from '../assets/images/suede_half_shoe_1798130323172.jpg';
import zannaBukarCapImg from '../assets/images/zanna_bukar_cap_1798130325360.jpg';
import creamLinenSetImg from '../assets/images/cream_linen_set_1798130325636.jpg';
import leatherCrossSandalsImg from '../assets/images/leather_cross_sandals_1798130325390.jpg';
import silkHeadwrapScarfImg from '../assets/images/silk_headwrap_scarf_1798130325808.jpg';
import forgedBrassCuffImg from '../assets/images/forged_brass_cuff_1798130880818.jpg';

export const HERO_IMAGE_URL = heroStorefrontImg;

export const SERVICE_FORM_OPTIONS = [
  'Business Website (₦10,000)',
  'Online Storefront (₦20,000)',
  'Custom Professional Website (Starting from ₦30,000)',
  'WhatsApp Ordering Integration',
  'Business Branding & Digital Presence',
  'Website Maintenance & Updates',
] as const;

export const WHY_ONLINE_POINTS = [
  {
    number: '01',
    title: 'Customers Search Before They Visit',
    description:
      'Shoppers across Jimeta, Yola Town, and Mubi compare businesses online before travelling to a physical stall. A structured storefront builds instant trust.',
  },
  {
    number: '02',
    title: 'Stop Losing Orders in Busy Chat Threads',
    description:
      'Posting products only on WhatsApp Status forces you to repeat prices and photos all day. A clean product catalogue lets buyers browse and send complete orders.',
  },
  {
    number: '03',
    title: 'Reach Buyers Beyond Your Street',
    description:
      'Share one reliable link on Instagram, Facebook, Google Business, and WhatsApp so customers across Adamawa State and Nigeria can order anytime.',
  },
];

export const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Share Your Business & Products',
    description:
      'Tell us your business name, prices, product photos, and WhatsApp ordering number. We guide you through every detail.',
  },
  {
    step: '02',
    title: 'We Design & Build Your Platform',
    description:
      'We craft a fast, mobile-ready website or online catalogue tailored to your brand colours, Naira pricing, and local customer habits.',
  },
  {
    step: '03',
    title: 'Launch & Receive WhatsApp Orders',
    description:
      'Customers browse your catalogue, pick items and quantities, and send structured order messages directly to your business WhatsApp.',
  },
];

export const SERVICES_LIST: ServiceOffering[] = [
  {
    number: '01',
    title: 'Professional Business Websites',
    summary:
      'Clean, credible websites for clinics, schools, tailors, consultants, restaurants, and service providers in Yola and Adamawa State.',
    deliverables: [
      'Mobile-friendly responsive layout',
      'Service pages, location & contact map details',
      'Fast loading on Nigerian mobile networks',
    ],
    formOptionValue: 'Business Website (₦10,000)',
  },
  {
    number: '02',
    title: 'Online Shops & Product Catalogues',
    summary:
      'Structured digital storefronts where customers search products, filter by category, check Naira prices, and build a shopping bag effortlessly.',
    deliverables: [
      'Searchable categories and product detail views',
      'Clear Naira pricing and size/variant selection',
      'Easy catalogue updates as stock changes',
    ],
    formOptionValue: 'Online Storefront (₦20,000)',
    featured: true,
  },
  {
    number: '03',
    title: 'WhatsApp Ordering Integration',
    summary:
      'Turn browsing into real sales by formatting customer carts into itemized WhatsApp order summaries sent straight to your business line.',
    deliverables: [
      'Automatic item, quantity, and total calculation',
      'One-tap WhatsApp checkout for mobile shoppers',
      'Direct customer inquiry buttons on key pages',
    ],
    formOptionValue: 'WhatsApp Ordering Integration',
  },
  {
    number: '04',
    title: 'Business Branding & Digital Presence',
    summary:
      'Give your business a cohesive, memorable look across your website, social profiles, and product presentation.',
    deliverables: [
      'Consistent typography, colour palette, and logo lockup',
      'Clear business messaging tailored to your audience',
      'Shareable storefront links for bio & WhatsApp profiles',
    ],
    formOptionValue: 'Business Branding & Digital Presence',
  },
  {
    number: '05',
    title: 'Website Maintenance & Updates',
    summary:
      'Keep your prices, new arrivals, seasonal promotions, and business hours accurate without worrying about technical details.',
    deliverables: [
      'Product additions and Naira price adjustments',
      'Content refreshes and seasonal banner updates',
      'Ongoing performance and reliability checks',
    ],
    formOptionValue: 'Website Maintenance & Updates',
  },
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'kl-kaftan-01',
    name: 'Zaria Forest Senator Kaftan',
    category: 'Kaftans & Agbada',
    price: 28500,
    shortDescription: 'Tailored cotton-cashmere kaftan with subtle antique gold collar embroidery.',
    fullDescription:
      'Cut in a clean modern silhouette from breathable cotton-cashmere blend, finished with delicate gold threadwork along the mandarin collar and placket. Built for Friday prayers, formal meetings, and weekend celebrations across Yola.',
    fabricNote: 'Breathable 260gsm cotton-cashmere weave · Hand-finished embroidery',
    sizes: ['M', 'L', 'XL', 'XXL'],
    imageUrl: kaftanForestImg,
    imagePosition: 'top',
    artworkVariant: 'photo',
    accentTone: '#0F2E22',
    secondaryTone: '#C59B48',
    availability: 'In Stock · Ready in 48 hrs',
  },
  {
    id: 'kl-dress-02',
    name: 'Benue Emerald Ankara Wrap Dress',
    category: 'Women\'s Wear',
    price: 22000,
    shortDescription: 'Structured geometric wax-print midi wrap dress with waist tie.',
    fullDescription:
      'Tailored from 100% combed wax-print cotton in rich emerald, cream, and warm ochre motifs. Features a flattering adjustable wrap waist, soft sleeve cuffs, and deep side pockets suited for both office days and evening events.',
    fabricNote: '100% Dutch-style cotton wax print · Full cotton lining',
    sizes: ['S', 'M', 'L', 'XL'],
    imageUrl: ankaraDressImg,
    imagePosition: 'top',
    artworkVariant: 'photo',
    accentTone: '#174030',
    secondaryTone: '#D4A853',
    availability: 'In Stock · Jimeta Studio',
  },
  {
    id: 'kl-agbada-03',
    name: 'Lamido Ivory Ceremonial Agbada',
    category: 'Kaftans & Agbada',
    price: 68000,
    shortDescription: 'Three-piece ivory woven cotton Agbada with heritage gold chest motif.',
    fullDescription:
      'A distinguished three-piece ensemble comprising the outer flowing gown, tailored inner tunic, and drawstring trousers. Features traditional northern Nigerian geometric chest embroidery executed in muted champagne gold thread.',
    fabricNote: 'Heavyweight stonewashed cotton · 3-piece complete set',
    sizes: ['M', 'L', 'XL', 'XXL'],
    imageUrl: agbadaGoldImg,
    imagePosition: 'top',
    artworkVariant: 'photo',
    accentTone: '#EDE5D4',
    secondaryTone: '#B88A38',
    availability: 'Made to Order · 3–5 Days',
  },
  {
    id: 'kl-bag-04',
    name: 'Jimeta Full-Grain Leather Tote',
    category: 'Footwear & Bags',
    price: 36500,
    shortDescription: 'Structured cognac leather handbag with solid brass clasp and interior zip.',
    fullDescription:
      'Hand-stitched from supple vegetable-tanned leather with reinforced rolled handles, protective brass base studs, and a spacious lined interior that fits a tablet, wallet, and daily essentials.',
    fabricNote: 'Full-grain Nigerian cowhide · Solid brushed brass hardware',
    sizes: ['One Size'],
    imageUrl: leatherBagImg,
    artworkVariant: 'photo',
    accentTone: '#8A4F28',
    secondaryTone: '#C59B48',
    availability: 'In Stock · Limited Batch',
  },
  {
    id: 'kl-cap-05',
    name: 'Aso-Oke Forest & Gold Kufi Set',
    category: 'Caps & Accessories',
    price: 12500,
    shortDescription: 'Handwoven Aso-Oke Kufi cap paired with matching folded pocket square.',
    fullDescription:
      'Loom-woven in small batches with deep forest cotton warp and fine metallic gold weft lines. Holds a crisp cylindrical silhouette and pairs effortlessly with ivory, cream, or dark green kaftans.',
    fabricNote: 'Handwoven cotton Aso-Oke · Reinforced inner band',
    sizes: ['21.5"', '22"', '22.5"', '23"'],
    imageUrl: asoOkeCapImg,
    artworkVariant: 'photo',
    accentTone: '#0F2E22',
    secondaryTone: '#C59B48',
    availability: 'In Stock · Ready Today',
  },
  {
    id: 'kl-boubou-06',
    name: 'Mandara Hand-Dyed Adire Boubou',
    category: 'Women\'s Wear',
    price: 26000,
    shortDescription: 'Relaxed silk-cotton Adire kaftan gown in deep sage and warm ivory.',
    fullDescription:
      'Crafted from fluid silk-blend cotton dyed by hand using traditional resist techniques. Designed with airy kimono sleeves, clean boat neckline, and effortless drape for warm Adamawa afternoons.',
    fabricNote: 'Hand-dyed silk-cotton blend · Breathable relaxed cut',
    sizes: ['S/M', 'L/XL'],
    imageUrl: adireBoubouImg,
    imagePosition: 'top',
    artworkVariant: 'photo',
    accentTone: '#1B4332',
    secondaryTone: '#E8DFCA',
    availability: 'In Stock · Ready Today',
  },
  {
    id: 'kl-slipper-07',
    name: 'Yola Heritage Suede Half-Shoe',
    category: 'Footwear & Bags',
    price: 19500,
    shortDescription: 'Cushioned forest suede slip-on mules tailored for native and casual wear.',
    fullDescription:
      'Built on a contoured leather footbed with durable rubber outsoles and soft suede uppers. Stitched cleanly along the vamp to pair naturally with Senator kaftans or tailored chinos.',
    fabricNote: 'Soft suede upper · Padded leather insole',
    sizes: ['41', '42', '43', '44', '45'],
    imageUrl: suedeHalfShoeImg,
    artworkVariant: 'photo',
    accentTone: '#163829',
    secondaryTone: '#B88A38',
    availability: 'In Stock · All Sizes',
  },
  {
    id: 'kl-zanna-08',
    name: 'Adamawa Embroidered Zanna Cap',
    category: 'Caps & Accessories',
    price: 14000,
    shortDescription: 'Classic northern Nigerian embroidered Zanna Bukar cap in ivory and gold.',
    fullDescription:
      'Intricately needle-embroidered in geometric lattice motifs over crisp cream cotton. Breathable eyelet stitching keeps the crown comfortable throughout outdoor ceremonies.',
    fabricNote: 'Combed cotton canvas · Artisan lattice embroidery',
    sizes: ['21.5"', '22"', '22.5"', '23"'],
    imageUrl: zannaBukarCapImg,
    artworkVariant: 'photo',
    accentTone: '#F4EFE2',
    secondaryTone: '#B88A38',
    availability: 'In Stock · Ready Today',
  },
  {
    id: 'kl-linen-09',
    name: 'Gongola Cream Linen Two-Piece',
    category: 'Kaftans & Agbada',
    price: 31000,
    shortDescription: 'Lightweight oatmeal linen long-sleeve tunic and matching drawstring trousers.',
    fullDescription:
      'Tailored specifically for sunny northern climates using pre-washed breathable linen-cotton. Features concealed horn buttons, crisp side vents, and tailored tapered trousers.',
    fabricNote: 'Washed linen-cotton blend · Cool-wear weave',
    sizes: ['M', 'L', 'XL'],
    imageUrl: creamLinenSetImg,
    artworkVariant: 'photo',
    accentTone: '#E5DEC9',
    secondaryTone: '#174030',
    availability: 'In Stock · Ready in 48 hrs',
  },
  {
    id: 'kl-sandal-10',
    name: 'Savanna Cross-Strap Leather Sandals',
    category: 'Footwear & Bags',
    price: 15500,
    shortDescription: 'Handcrafted tan leather cross-strap sandals with stitched sole.',
    fullDescription:
      'Made by skilled leatherworkers using thick vegetable-tanned straps and an ergonomic cushioned sole that moulds comfortably to your foot over time.',
    fabricNote: 'Vegetable-tanned cowhide · Non-slip sole',
    sizes: ['39', '40', '41', '42', '43', '44'],
    imageUrl: leatherCrossSandalsImg,
    artworkVariant: 'photo',
    accentTone: '#9C5E30',
    secondaryTone: '#13221B',
    availability: 'In Stock · Ready Today',
  },
  {
    id: 'kl-scarf-11',
    name: 'Atampa & Silk Headwrap Scarf',
    category: 'Women\'s Wear',
    price: 9500,
    shortDescription: 'Generous emerald-and-gold botanical print silk-touch wrap scarf.',
    fullDescription:
      'Soft matte silk-twill finish that ties cleanly without slipping. Sized generously for headwraps, shoulder draping over plain gowns, or handbag styling.',
    fabricNote: 'Matte silk-twill finish · Rolled edge hem',
    sizes: ['One Size (180cm × 70cm)'],
    imageUrl: silkHeadwrapScarfImg,
    artworkVariant: 'photo',
    accentTone: '#0F2E22',
    secondaryTone: '#D4A853',
    availability: 'In Stock · Ready Today',
  },
  {
    id: 'kl-cuff-12',
    name: 'Forged Brass Minimalist Cuff',
    category: 'Caps & Accessories',
    price: 8500,
    shortDescription: 'Brushed antique gold-tone brass wrist cuff with subtle engraved ridge.',
    fullDescription:
      'Hand-shaped solid brass bracelet finished in warm satin polish. Gently adjustable to sit cleanly beneath a kaftan cuff or alongside a classic leather wristwatch.',
    fabricNote: 'Solid brushed brass · Anti-tarnish lacquer',
    sizes: ['Adjustable'],
    imageUrl: forgedBrassCuffImg,
    artworkVariant: 'photo',
    accentTone: '#B88A38',
    secondaryTone: '#0F2E22',
    availability: 'In Stock · Ready Today',
  },
];

export const SAMPLE_CLIENT_STORIES = [
  {
    label: 'Sample Case Study · Fashion & Tailoring',
    business: 'Kano-Yola Couture (Illustrative Example)',
    location: 'Jimeta, Yola North',
    before: 'Previously sent 15+ individual photos manually on WhatsApp whenever clients asked for available kaftans.',
    outcome:
      'With an Online Storefront, customers browse sizes and Naira prices first and send a complete order list in one message.',
  },
  {
    label: 'Sample Case Study · Food & Catering',
    business: 'Savanna Spice Kitchen (Illustrative Example)',
    location: 'Yola Town, Adamawa',
    before: 'Customers struggled to find daily platter prices and delivery details from buried social media posts.',
    outcome:
      'A clean Business Website displays menu packages, event trays, and one-tap WhatsApp booking.',
  },
  {
    label: 'Sample Case Study · Leather & Footwear',
    business: 'Benue Valley Leathercraft (Illustrative Example)',
    location: 'Mubi & Yola Delivery',
    before: 'Buyers outside Yola were unsure whether orders were legitimate without a real web presence.',
    outcome:
      'A branded catalogue link in social bios gives out-of-state buyers confidence to place wholesale and retail orders.',
  },
];

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'business-website',
    name: 'Business Website',
    priceLabel: '₦10,000',
    summary:
      'Best for local service businesses, tailors, clinics, salons, and consultants ready to look credible online.',
    features: [
      'Clean responsive website tailored to your business',
      'About, Services, Location & Contact sections',
      'Direct WhatsApp inquiry button',
      'Mobile-friendly layout for Yola & Adamawa shoppers',
    ],
    ctaLabel: 'Choose Business Website',
    formOptionValue: 'Business Website (₦10,000)',
  },
  {
    id: 'online-storefront',
    name: 'Online Storefront',
    priceLabel: '₦20,000',
    summary:
      'Built for retail shops, boutiques, food vendors, and sellers taking product orders directly through WhatsApp.',
    features: [
      'Searchable product catalogue with categories',
      'Product detail views with Naira pricing & variants',
      'Interactive shopping bag with automatic subtotal',
      'Formatted WhatsApp checkout order messages',
    ],
    recommended: true,
    ctaLabel: 'Choose Online Storefront',
    formOptionValue: 'Online Storefront (₦20,000)',
  },
  {
    id: 'custom-professional',
    name: 'Custom Professional Website',
    pricePrefix: 'Starting from',
    priceLabel: '₦30,000',
    summary:
      'Designed for growing brands needing multi-page architecture, custom workflows, booking systems, or larger catalogues.',
    features: [
      'Bespoke multi-section design & brand styling',
      'Extended product or service catalogue structure',
      'Custom lead capture, booking, or API integrations',
      'Priority setup consultation & maintenance plan options',
    ],
    ctaLabel: 'Request Custom Quote',
    formOptionValue: 'Custom Professional Website (Starting from ₦30,000)',
  },
];
