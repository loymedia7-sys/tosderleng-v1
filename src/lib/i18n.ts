import type { Language, LocalizedText } from '../types';

export function pickLocalized(text: LocalizedText | undefined | null, lang: Language): string {
  if (!text) return '';
  return lang === 'km' ? text.km || text.en || '' : text.en || text.km || '';
}

export const UI_COPY: Record<string, LocalizedText> = {
  appName: { km: 'តោះដើរលេង', en: 'TosDerLeng' },
  appSubtitle: { km: 'ស្វែងយល់ពីខេត្តបាត់ដំបង', en: 'Battambang Explorer' },
  navHome: { km: 'ទំព័រដើម', en: 'Home' },
  navExplore: { km: 'ស្វែងរក', en: 'Explore' },
  navMap: { km: 'ផែនទី', en: 'Map' },
  navSaved: { km: 'រក្សាទុក', en: 'Saved' },
  navProfile: { km: 'គណនី', en: 'Profile' },
  navTrips: { km: 'ផែនការដំណើរ', en: 'Trips' },
  navFood: { km: 'ម្ហូបអាហារ', en: 'Food' },
  navStays: { km: 'កន្លែងស្នាក់នៅ', en: 'Stays' },
  navPlaces: { km: 'ទីកន្លែងទាំងអស់', en: 'All Places' },
  navLiveFriends: { km: 'មិត្តភក្តិផ្ទាល់', en: 'Live Friends' },
  navOffline: { km: 'អហ្វឡាញ', en: 'Offline' },
  navAbout: { km: 'អំពីយើង', en: 'About' },
  heroTitle: { km: 'តោះដើរលេង ខេត្តបាត់ដំបង', en: 'Explore Battambang Like a Local' },
  heroDesc: {
    km: 'ស្វែងរកតំបន់ទេសចរណ៍ ប្រាសាទបុរាណ ភ្នំធម្មជាតិ ម្ហូបឆ្ងាញ់ និងផែនទីបង្ហាញផ្លូវនៅទូទាំងខេត្តបាត់ដំបង',
    en: 'Discover ancient temples, limestone caves, bamboo trains, local food, and interactive trails across Battambang Province.',
  },
  searchPlaceholder: {
    km: 'ស្វែងរកទីកន្លែង ដូចជា ភ្នំសំពៅ វត្តបាណន់...',
    en: 'Search places, e.g. Phnom Sampeau, Wat Banan...',
  },
  popularDestinations: { km: 'តំបន់ទេសចរណ៍ពេញនិយម', en: 'Popular Destinations' },
  exploreOnMap: { km: 'ស្វែងយល់លើផែនទីអន្តរកម្ម', en: 'Explore on Interactive Map' },
  exploreOnMapDesc: {
    km: 'មើលទីតាំងទាំងអស់ ទីតាំងតូចៗក្នុងតំបន់ ដានផ្លូវ និងទិសដៅធ្វើដំណើរ',
    en: 'Browse every attraction pin, sub-locations inside major sites, distances, and turn-by-turn directions.',
  },
  openMap: { km: 'បើកផែនទីពេញ', en: 'Open Full Map' },
  recommended: { km: 'ណែនាំសម្រាប់អ្នក', en: 'Recommended For You' },
  hiddenGems: { km: 'តំបន់ស្ងប់ស្ងាត់គួរទៅលេង', en: 'Hidden Gems' },
  thingsToDo: { km: 'សកម្មភាពគួរធ្វើ', en: 'Things to Do' },
  localFoodStays: { km: 'ម្ហូបឆ្ងាញ់ និងកន្លែងស្នាក់នៅ', en: 'Local Food & Stays' },
  suggestedItineraries: { km: 'ផែនការដំណើរណែនាំ', en: 'Suggested Itineraries' },
  recentlyAdded: { km: 'ទើបបន្ថែមថ្មីៗ', en: 'Recently Added' },
  seeAll: { km: 'មើលទាំងអស់', en: 'See all' },
  directions: { km: 'បង្ហាញផ្លូវ', en: 'Directions' },
  save: { km: 'រក្សាទុក', en: 'Save' },
  saved: { km: 'បានរក្សាទុក', en: 'Saved' },
  share: { km: 'ចែករំលែក', en: 'Share' },
  copied: { km: 'បានចម្លងតំណ!', en: 'Link copied!' },
  freeEntry: { km: 'ចូលទស្សនាឥតគិតថ្លៃ', en: 'Free Entry' },
  paidEntry: { km: 'មានសំបុត្រចូល', en: 'Ticketed' },
  aboutPlace: { km: 'អំពីទីកន្លែងនេះ', en: 'About this destination' },
  highlights: { km: 'ចំណុចពិសេស', en: 'Highlights' },
  subLocations: { km: 'ទីកន្លែងតូចៗនៅខាងក្នុង', en: 'Points of Interest Inside' },
  visitorInfo: { km: 'ព័ត៌មានសម្រាប់អ្នកទេសចរ', en: 'Visitor Information' },
  nearbyServices: { km: 'សេវាកម្ម និងម្ហូបអាហារជិតខាង', en: 'Nearby Food & Services' },
  reviewsTitle: { km: 'ការវាយតម្លៃ និងមតិអ្នកទេសចរ', en: 'Ratings & Visitor Reviews' },
  writeReview: { km: 'សរសេរការវាយតម្លៃ', en: 'Write a Review' },
  relatedPlaces: { km: 'ទីកន្លែងជិតខាងផ្សេងទៀត', en: 'Related Nearby Places' },
  signInGoogle: { km: 'ចូលគណនីជាមួយ Google', en: 'Sign in with Google' },
  signOut: { km: 'ចាកចេញ', en: 'Sign out' },
  adminPanel: { km: 'ផ្ទាំងគ្រប់គ្រង Admin', en: 'Admin Dashboard' },
  allCategories: { km: 'ទាំងអស់', en: 'All' },
  allDistricts: { km: 'ស្រុក/ក្រុងទាំងអស់', en: 'All Districts' },
  mapView: { km: 'ផែនទី', en: 'Map' },
  listView: { km: 'បញ្ជី', en: 'List' },
  standardLayer: { km: 'ផែនទីធម្មតា', en: 'Standard' },
  satelliteLayer: { km: 'ផ្កាយរណប', en: 'Satellite' },
  nearMe: { km: 'ជិតខ្ញុំ', en: 'Near Me' },
  cleanliness: { km: 'អនាម័យ', en: 'Cleanliness' },
  accessibility: { km: 'ភាពងាយស្រួលក្នុងការធ្វើដំណើរ', en: 'Accessibility' },
  facilities: { km: 'សេវាកម្ម និងបរិក្ខារ', en: 'Facilities' },
  valueForMoney: { km: 'តម្លៃសមរម្យ', en: 'Value for money' },
  overallExperience: { km: 'បទពិសោធន៍សរុប', en: 'Overall experience' },
  pendingApproval: {
    km: 'កំពុងរង់ចាំការអនុម័តពី Admin',
    en: 'Pending admin approval',
  },
  reviewsCount: { km: 'មតិ', en: 'reviews' },
  minutes: { km: 'នាទី', en: 'min' },
  hours: { km: 'ម៉ោង', en: 'hrs' },
  stops: { km: 'ទីតាំង', en: 'stops' },
};

export function t(key: keyof typeof UI_COPY, lang: Language): string {
  const entry = UI_COPY[key];
  if (!entry) return String(key);
  return entry[lang] || entry.en;
}
