export type Language = 'km' | 'en';

export interface LocalizedText {
  km: string;
  en: string;
}

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface GalleryPhoto {
  url: string;
  caption?: string;
  attribution?: string;
  order: number;
}

export interface VisitorInfo {
  openingHours: {
    km: string;
    en: string;
  };
  entranceFee: {
    local: string;
    foreigner: string;
  };
  estimatedVisitMinutes: number;
  facilities: string[];
  tips?: LocalizedText;
}

export interface Destination {
  id: string;
  name: LocalizedText;
  slug: string;
  categoryId: string;
  districtId: string;
  description: LocalizedText;
  highlights: LocalizedText[];
  altNames: string[];
  coverImage: string;
  gallery: GalleryPhoto[];
  location: GeoCoordinates;
  visitorInfo: VisitorInfo;
  rating: {
    average: number;
    count: number;
  };
  viewCount: number;
  isFree: boolean;
  hiddenGem: boolean;
  featured: boolean;
  status: 'draft' | 'published';
  seo?: {
    titleKm?: string;
    titleEn?: string;
    descriptionKm?: string;
    descriptionEn?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  destinationId: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  category: string;
  location?: GeoCoordinates;
  durationMinutes: number;
  status: 'draft' | 'published';
}

export interface SubLocation {
  id: string;
  destinationId: string;
  name: LocalizedText;
  description: LocalizedText;
  images: string[];
  location: GeoCoordinates;
  distanceMeters?: number;
  categoryId: string;
  status: 'draft' | 'published';
}

export interface Category {
  id: string;
  slug: string;
  name: LocalizedText;
  icon: string;
  color: string;
  order: number;
}

export interface District {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  center: GeoCoordinates;
}

export type ServiceType = 'food' | 'stay' | 'facility';

export interface ServiceItem {
  id: string;
  type: ServiceType;
  name: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  address: string;
  districtId: string;
  destinationId?: string;
  location: GeoCoordinates;
  openingHours?: string;
  contact?: string;
  priceRange?: string;
  rating: number;
  status: 'draft' | 'published';
}

export interface ReviewCategoryRatings {
  cleanliness: number;
  accessibility: number;
  facilities: number;
  valueForMoney: number;
}

export interface Review {
  id: string;
  destinationId: string;
  userId: string;
  userName: string;
  userPhoto: string;
  rating: number;
  categories: ReviewCategoryRatings;
  comment: string;
  visitWith: 'solo' | 'couple' | 'family' | 'friends' | 'group';
  photos: string[];
  helpfulCount: number;
  helpfulBy: string[];
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  photoURL: string;
  email: string;
  preferredLanguage: Language;
  role: 'visitor' | 'admin';
  createdAt: string;
  lastLoginAt?: string;
}

export interface VisitLog {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Phnom_Penh
  sessionId: string;
  path: string;
  device: 'mobile' | 'desktop';
  createdAt: string;
}

export interface AuthEvent {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Phnom_Penh
  userId: string;
  type: 'register' | 'login';
  createdAt: string;
}

export interface Favorite {
  id: string;
  userId: string;
  destinationId: string;
  createdAt: string;
}

export interface ItineraryStop {
  destinationId: string;
  note?: string;
  order: number;
}

export interface Itinerary {
  id: string;
  slug: string;
  ownerId: string;
  title: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  travelDate?: string;
  stops: ItineraryStop[];
  estimatedDistanceKm: number;
  estimatedDurationHours: number;
  isCurated: boolean;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VisitorPhoto {
  id: string;
  destinationId: string;
  userId: string;
  userName: string;
  url: string;
  caption: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ContentReport {
  id: string;
  targetType: 'review' | 'visitorPhoto';
  targetId: string;
  reporterId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface PlatformAnalytics {
  id: string;
  totalViews: number;
  destinationViews: Record<string, number>;
  updatedAt: string;
}

export interface SiteSettings {
  id: string;
  heroImage: string;
  heroTitleKm?: string;
  heroTitleEn?: string;
  heroSubtitleKm?: string;
  heroSubtitleEn?: string;
  updatedAt?: string;
}

export interface MapLocationEntity {
  entityType: 'destination' | 'subLocation' | 'service';
  entityId: string;
  slug?: string;
  name: LocalizedText;
  latitude: number;
  longitude: number;
  categoryId: string;
  parentDestinationId: string | null;
  coverImage: string;
  rating?: number;
  subtitle?: LocalizedText;
}
