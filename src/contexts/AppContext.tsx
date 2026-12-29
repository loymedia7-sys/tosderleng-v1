import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, signInWithGooglePopup, signOutUser } from '../lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  ensureUserProfile,
  fetchPublicCatalog,
  seedMissingBattambangData,
  subscribeUserFavorites,
  toggleFavoriteInDb,
  updateUserLanguage,
} from '../services/firestoreService';
import type {
  Activity,
  Category,
  Destination,
  District,
  Favorite,
  Itinerary,
  Language,
  PlatformAnalytics,
  ServiceItem,
  SiteSettings,
  SubLocation,
  UserProfile,
  VisitorPhoto,
} from '../types';
import { SEED_ANALYTICS } from '../data/battambangSeed';

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authLoading: boolean;
  isAdmin: boolean;
  signIn: () => Promise<FirebaseUser | null>;
  signOut: () => Promise<void>;
  catalogLoading: boolean;
  isSeeded: boolean;
  destinations: Destination[];
  activities: Activity[];
  subLocations: SubLocation[];
  categories: Category[];
  districts: District[];
  services: ServiceItem[];
  itineraries: Itinerary[];
  visitorPhotos: VisitorPhoto[];
  analytics: PlatformAnalytics;
  siteSettings: SiteSettings;
  refreshCatalog: () => Promise<void>;
  favorites: Favorite[];
  isFavorited: (destinationId: string) => boolean;
  toggleFavorite: (destinationId: string) => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  authPromptError: string | null;
  clearAuthPromptError: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem('tdl_lang') : null;
    return stored === 'en' ? 'en' : 'km';
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hasAdminClaim, setHasAdminClaim] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authPromptError, setAuthPromptError] = useState<string | null>(null);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [isSeeded, setIsSeeded] = useState(false);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [subLocations, setSubLocations] = useState<SubLocation[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [visitorPhotos, setVisitorPhotos] = useState<VisitorPhoto[]>([]);
  const [analytics, setAnalytics] = useState<PlatformAnalytics>(SEED_ANALYTICS);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    const data = await fetchPublicCatalog();
    setIsSeeded(data.isSeeded);
    setDestinations(data.destinations);
    setActivities(data.activities);
    setSubLocations(data.subLocations);
    setCategories(data.categories);
    setDistricts(data.districts);
    setServices(data.services);
    setItineraries(data.itineraries);
    setVisitorPhotos(data.visitorPhotos);
    setAnalytics(data.analytics);
    setSiteSettings(data.siteSettings);
    setCatalogLoading(false);
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem('tdl_lang', lang);
  }, [lang]);

  const syncSignedInUser = useCallback(
    async (u: FirebaseUser, forceTokenRefresh = false) => {
      setAuthLoading(true);
      try {
        // Check server-issued Firebase Auth custom claims (never client-editable)
        const tokenResult = await u.getIdTokenResult(forceTokenRefresh);
        const claimIsAdmin =
          tokenResult.claims?.admin === true || tokenResult.claims?.role === 'admin';
        setHasAdminClaim(claimIsAdmin);

        // Fetch or bootstrap Firestore user profile (enforced by Firestore Security Rules)
        const userProf = await ensureUserProfile({
          uid: u.uid,
          displayName: u.displayName,
          email: u.email,
          photoURL: u.photoURL,
          emailVerified: u.emailVerified,
        });

        // Set profile immediately so admin access is never blocked by background tasks
        setProfile(userProf);
        if (userProf.preferredLanguage === 'en' || userProf.preferredLanguage === 'km') {
          setLangState(userProf.preferredLanguage);
        }

        // Background non-blocking catalog sync for admins (errors here cannot downgrade admin profile)
        if (userProf.role === 'admin' || claimIsAdmin) {
          seedMissingBattambangData()
            .then((added) => {
              if (added > 0) refreshCatalog();
            })
            .catch((seedErr) => {
              console.warn('Background catalog sync skipped:', seedErr);
            });
        }
      } catch (err) {
        console.error('Failed to sync profile:', err);
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshCatalog]
  );

  useEffect(() => {
    let favUnsub: (() => void) | null = null;
    const authUnsub = onAuthStateChanged(auth, async (u) => {
      favUnsub?.();
      favUnsub = null;
      setFirebaseUser(u);

      if (!u) {
        setProfile(null);
        setHasAdminClaim(false);
        setFavorites([]);
        setAuthLoading(false);
        return;
      }

      await syncSignedInUser(u, true);

      favUnsub = subscribeUserFavorites(u.uid, (items) => {
        setFavorites(items);
      });
    });

    return () => {
      authUnsub();
      favUnsub?.();
    };
  }, [syncSignedInUser]);

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      if (firebaseUser) {
        updateUserLanguage(firebaseUser.uid, next).catch(() => {});
      }
    },
    [firebaseUser]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'km' ? 'en' : 'km');
  }, [lang, setLang]);

  const signIn = useCallback(async () => {
    setAuthPromptError(null);
    try {
      const cred = await signInWithGooglePopup();
      return cred?.user ?? null;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setAuthPromptError(code);
      } else {
        setAuthPromptError(err instanceof Error ? err.message : 'Sign-in failed');
      }
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setProfile(null);
    setHasAdminClaim(false);
    setFavorites([]);
    showToast(lang === 'km' ? 'បានចាកចេញពីគណនី' : 'Signed out');
  }, [lang, showToast]);

  const isFavorited = useCallback(
    (destinationId: string) => favorites.some((f) => f.destinationId === destinationId),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (destinationId: string) => {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        currentUser = await signIn();
        if (!currentUser) return;
      }
      const already = favorites.some((f) => f.destinationId === destinationId);
      await toggleFavoriteInDb(currentUser.uid, destinationId, already);
      showToast(
        already
          ? lang === 'km'
            ? 'បានដកចេញពីបញ្ជីរក្សាទុក'
            : 'Removed from saved places'
          : lang === 'km'
          ? 'បានរក្សាទុកទីកន្លែង!'
          : 'Saved to your favorites!'
      );
    },
    [favorites, lang, showToast, signIn]
  );

  const isAdmin = profile?.role === 'admin' || hasAdminClaim;

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      firebaseUser,
      profile,
      authLoading,
      isAdmin,
      signIn,
      signOut,
      catalogLoading,
      isSeeded,
      destinations,
      activities,
      subLocations,
      categories,
      districts,
      services,
      itineraries,
      visitorPhotos,
      analytics,
      siteSettings,
      refreshCatalog,
      favorites,
      isFavorited,
      toggleFavorite,
      toast,
      showToast,
      authPromptError,
      clearAuthPromptError: () => setAuthPromptError(null),
    }),
    [
      lang,
      setLang,
      toggleLang,
      firebaseUser,
      profile,
      authLoading,
      isAdmin,
      signIn,
      signOut,
      catalogLoading,
      isSeeded,
      destinations,
      activities,
      subLocations,
      categories,
      districts,
      services,
      itineraries,
      visitorPhotos,
      analytics,
      siteSettings,
      refreshCatalog,
      favorites,
      isFavorited,
      toggleFavorite,
      toast,
      showToast,
      authPromptError,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
