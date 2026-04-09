export interface Product {
  id: string;
  name: string;
  price: number;
  business: string; // Formerly business  
  business_name?: string; // Formerly business_name
  businessId?: string; // Formerly businessId
  image: string;
  images?: string[];
  category: string;
  category_slug?: string;
  rating: number;
  reviews: number;
  reviewCount?: number;
  averageRating?: number;
  pickupTime: string;
  isNew?: boolean;
  discount?: number;
  businessPostcode?: string; // Formerly businessPostcode
  businessCity?: string; // Formerly businessCity
  postcode?: string;
  city?: string;
  /** Business location for MapView (from geocoding); set by API when available */
  business_latitude?: number | null;
  business_longitude?: number | null;
  isApproved?: boolean;
  stock?: number;
  description?: string;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string;
}

export interface CartItem {
  duration_minutes: any;
  id: string;
  product_id: string;
  quantity: number;
  name: string;
  price: number;
  images: string[];
  stock: number;
  business_name: string; // Formerly businessName
  business_id: string; // Formerly businessId
  product?: Product;
}

export interface Order {
  id: string;
  user_id: string;
  status: 'awaiting_payment' | 'pending' | 'processing' | 'cancelled' | 'ready' | 'complete';
  total: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  serviceItems?: OrderServiceItem[];
  shipping_address?: string;
  shipping_postcode?: string;
  shipping_city?: string;
  shipping_phone?: string;
  discount_code?: string;
  discount_amount?: number;
  points_used?: number;
  points_earned?: number;
  booking_date?: string;
  booking_time?: string;
  booking_duration_minutes?: number;
  booking_status?: string;
  stripe_payment_intent_id?: string | null;
  stripe_session_id?: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  price: number;
  // Product data flattened from API response
  product_name: string;
  images: string[] | string; // Can be array or JSON string
  product_description?: string;
  // Optional nested product for backward compatibility
  product?: Product;
}

export interface OrderServiceItem {
  id: string;
  order_id: string;
  service_id: string;
  quantity: number;
  price: number;
  service_name: string;
  images: string[] | string;
  service_description?: string;
  booking_date?: string;
  booking_time?: string;
  booking_duration_minutes?: number;
  booking_status?: string;
}

export interface UserPoints {
  balance: number;
  totalEarned: number;
  totalRedeemed: number;
}

export interface PointsTransaction {
  id: string;
  user_id: string;
  amount: number;
  type: 'earned' | 'redeemed';
  description: string;
  created_at: string;
  order_id?: string;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  username: string;
  email: string;
}

export interface BusinessProfile {
  id: string;
  business_name: string;
  primary_category_name?: string;
  business_address?: string;
  postcode?: string;
  city?: string;
  phone?: string;
  banner_image?: string;
  follower_count: number;
  isFollowing?: boolean;
}

export interface BusinessPost {
  id: string;
  content: string;
  images: string[];
  created_at: string;
  updated_at?: string;
}

export interface DashboardStats {
  totalProducts: number;
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  recentOrders: Order[];
  topProducts: Array<{
    id: string;
    name: string;
    price: number;
    order_count: number;
  }>;
}

export interface Message {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read: boolean;
  sender_name?: string;
}

export interface ChatRoom {
  id: string;
  type: 'buyer-seller' | 'support';
  participants: string[];
  last_message?: Message;
  unread_count?: number;
  other_user?: {
    id: string;
    username: string;
    role: string;
  };
}

