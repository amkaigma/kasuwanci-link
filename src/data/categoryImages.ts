import catAutomotive from '../assets/images/cat_automotive_1798215083964.jpg';
import catBeautyPersonalCare from '../assets/images/cat_beauty_personal_care_1798213801350.jpg';
import catBooksStationery from '../assets/images/cat_books_stationery_1798215084833.jpg';
import catElectronics from '../assets/images/cat_electronics_v2_1798216682235.jpg';
import catFashionClothing from '../assets/images/cat_fashion_clothing_v2_1798216679994.jpg';
import catFoodGroceries from '../assets/images/cat_food_groceries_v2_1798216682092.jpg';
import catHealthWellness from '../assets/images/cat_health_wellness_1798215082570.jpg';
import catHomeLiving from '../assets/images/cat_home_living_v2_1798216683902.jpg';
import catOtherProducts from '../assets/images/cat_other_products_1798215083068.jpg';
import catPhonesAccessories from '../assets/images/cat_phones_accessories_v2_1798216679067.jpg';
import catShoesBags from '../assets/images/cat_shoes_bags_1798215080823.jpg';
import catSportsFitness from '../assets/images/cat_sports_fitness_v2_1798216684113.jpg';

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  'fashion-clothing': catFashionClothing,
  electronics: catElectronics,
  'food-groceries': catFoodGroceries,
  'beauty-personal-care': catBeautyPersonalCare,
  'home-living': catHomeLiving,
  'phones-accessories': catPhonesAccessories,
  'shoes-bags': catShoesBags,
  'sports-fitness': catSportsFitness,
  'health-wellness': catHealthWellness,
  'books-stationery': catBooksStationery,
  automotive: catAutomotive,
  'other-products': catOtherProducts,
};

export function resolveCategoryImage(categoryId: string): string | undefined {
  return CATEGORY_IMAGE_MAP[categoryId];
}

export function getAllCategoryImageEntries(): Array<{ categoryId: string; src: string }> {
  return Object.entries(CATEGORY_IMAGE_MAP).map(([categoryId, src]) => ({
    categoryId,
    src,
  }));
}
