export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string;
}

// Note: Categories should be fetched from the API endpoint /api/categories
// This is kept as a fallback for offline/initial load scenarios
// The API returns categories from the database with the comprehensive list
export const CATEGORIES: Category[] = [
  { id: "1", name: "Food & Drink", slug: "food-drink", icon: "🍽️" },
  { id: "2", name: "Health & Beauty", slug: "health-beauty", icon: "💄" },
  { id: "3", name: "Fashion & Accessories", slug: "fashion-accessories", icon: "👗" },
  { id: "4", name: "Home & Living", slug: "home-living", icon: "🏠" },
  { id: "5", name: "Electronics & Tech", slug: "electronics-tech", icon: "📱" },
  { id: "6", name: "Books, Music & Hobbies", slug: "books-music-hobbies", icon: "📚" },
  { id: "7", name: "Kids & Family", slug: "kids-family", icon: "👶" },
  { id: "8", name: "Sports & Outdoors", slug: "sports-outdoors", icon: "⚽" },
  { id: "9", name: "Gifts, Flowers & Stationery", slug: "gifts-flowers-stationery", icon: "🎁" },
  { id: "10", name: "Pets", slug: "pets", icon: "🐾" },
  { id: "11", name: "Services", slug: "services", icon: "🔧" },
  { id: "12", name: "Other", slug: "other", icon: "📦" },
];

