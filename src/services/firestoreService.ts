import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  SEED_ACTIVITIES,
  SEED_ANALYTICS,
  SEED_CATEGORIES,
  SEED_DESTINATIONS,
  SEED_DISTRICTS,
  SEED_ITINERARIES,
  SEED_SERVICES,
  SEED_SUBLOCATIONS,
} from '../data/battambangSeed';
import { getCambodiaDateKey } from '../lib/analyticsDates';
import type {
  Activity,
  AuthEvent,
  Category,
  ContentReport,
  Destination,
  District,
  Favorite,
  Itinerary,
  Language,
  PlatformAnalytics,
  Review,
  ServiceItem,
  SiteSettings,
  SubLocation,
  UserProfile,
  VisitLog,
  VisitorPhoto,
} from '../types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'site',
  heroImage:
    'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1600&q=85',
  heroTitleKm: 'តោះដើរលេង ខេត្តបាត់ដំបង',
  heroTitleEn: 'Explore Battambang Like a Local',
  heroSubtitleKm:
    'ស្វែងរកតំបន់ទេសចរណ៍ ប្រាសាទបុរាណ ភ្នំធម្មជាតិ ម្ហូបឆ្ងាញ់ និងផែនទីបង្ហាញផ្លូវនៅទូទាំងខេត្តបាត់ដំបង',
  heroSubtitleEn:
    'Discover ancient temples, limestone caves, bamboo trains, local food, and interactive trails across Battambang Province.',
};

export async function saveSiteSettings(settings: SiteSettings) {
  try {
    await setDoc(
      doc(db, 'settings', 'site'),
      {
        id: 'site',
        heroImage: settings.heroImage,
        heroTitleKm: settings.heroTitleKm || '',
        heroTitleEn: settings.heroTitleEn || '',
        heroSubtitleKm: settings.heroSubtitleKm || '',
        heroSubtitleEn: settings.heroSubtitleEn || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/site');
  }
}

export async function fetchPublicCatalog() {
  try {
    const [destSnap, actSnap, subSnap, catSnap, distSnap, svcSnap, itinSnap, photoSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'destinations'), where('status', '==', 'published'))),
        getDocs(query(collection(db, 'activities'), where('status', '==', 'published'))),
        getDocs(query(collection(db, 'subLocations'), where('status', '==', 'published'))),
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'districts')),
        getDocs(query(collection(db, 'services'), where('status', '==', 'published'))),
        getDocs(query(collection(db, 'itineraries'), where('isPublic', '==', true))),
        getDocs(query(collection(db, 'visitorPhotos'), where('status', '==', 'approved'))),
      ]);

    const destinations = destSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Destination);
    const activities = actSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Activity);
    const subLocations = subSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as SubLocation);
    const categories = catSnap.docs
      .map((d) => ({ ...d.data(), id: d.id }) as Category)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const districts = distSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as District);
    const services = svcSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as ServiceItem);
    const itineraries = itinSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Itinerary);
    const visitorPhotos = photoSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as VisitorPhoto);

    let analytics: PlatformAnalytics = SEED_ANALYTICS;
    try {
      const anSnap = await getDoc(doc(db, 'analytics', 'overview'));
      if (anSnap.exists()) {
        analytics = { ...anSnap.data(), id: anSnap.id } as PlatformAnalytics;
      }
    } catch {
      // Analytics doc may not exist yet
    }

    let siteSettings: SiteSettings = DEFAULT_SITE_SETTINGS;
    try {
      const setSnap = await getDoc(doc(db, 'settings', 'site'));
      if (setSnap.exists()) {
        siteSettings = {
          ...DEFAULT_SITE_SETTINGS,
          ...(setSnap.data() as Partial<SiteSettings>),
          id: 'site',
        };
      }
    } catch {
      // Site settings doc may not exist yet
    }

    const isSeeded = destinations.length > 0;
    return {
      isSeeded,
      destinations: isSeeded ? destinations : SEED_DESTINATIONS,
      activities: activities.length > 0 ? activities : SEED_ACTIVITIES,
      subLocations: subLocations.length > 0 ? subLocations : SEED_SUBLOCATIONS,
      categories: categories.length > 0 ? categories : SEED_CATEGORIES,
      districts: districts.length > 0 ? districts : SEED_DISTRICTS,
      services: services.length > 0 ? services : SEED_SERVICES,
      itineraries: itineraries.length > 0 ? itineraries : SEED_ITINERARIES,
      visitorPhotos,
      analytics,
      siteSettings,
    };
  } catch (err) {
    console.warn('Firestore public catalog fetch fallback:', err);
    return {
      isSeeded: false,
      destinations: SEED_DESTINATIONS,
      activities: SEED_ACTIVITIES,
      subLocations: SEED_SUBLOCATIONS,
      categories: SEED_CATEGORIES,
      districts: SEED_DISTRICTS,
      services: SEED_SERVICES,
      itineraries: SEED_ITINERARIES,
      visitorPhotos: [] as VisitorPhoto[],
      analytics: SEED_ANALYTICS,
      siteSettings: DEFAULT_SITE_SETTINGS,
    };
  }
}

export async function fetchAllAdminCatalog() {
  try {
    const [
      destSnap,
      actSnap,
      subSnap,
      catSnap,
      distSnap,
      svcSnap,
      itinSnap,
      revSnap,
      photoSnap,
      repSnap,
      userSnap,
      visitSnap,
      authEventSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'destinations')),
      getDocs(collection(db, 'activities')),
      getDocs(collection(db, 'subLocations')),
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'districts')),
      getDocs(collection(db, 'services')),
      getDocs(collection(db, 'itineraries')),
      getDocs(collection(db, 'reviews')),
      getDocs(collection(db, 'visitorPhotos')),
      getDocs(collection(db, 'reports')),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'visitLogs')).catch(() => null),
      getDocs(collection(db, 'authEvents')).catch(() => null),
    ]);

    return {
      destinations: destSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Destination),
      activities: actSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Activity),
      subLocations: subSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as SubLocation),
      categories: catSnap.docs
        .map((d) => ({ ...d.data(), id: d.id }) as Category)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      districts: distSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as District),
      services: svcSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as ServiceItem),
      itineraries: itinSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Itinerary),
      reviews: revSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Review),
      visitorPhotos: photoSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as VisitorPhoto),
      reports: repSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as ContentReport),
      users: userSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as UserProfile),
      visitLogs: visitSnap
        ? visitSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as VisitLog)
        : [],
      authEvents: authEventSnap
        ? authEventSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as AuthEvent)
        : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_catalog');
  }
}

export async function seedMissingBattambangData(): Promise<number> {
  try {
    const existing = await fetchAllAdminCatalog();
    const existingDestIds = new Set(existing.destinations.map((d) => d.id));
    const existingActIds = new Set(existing.activities.map((a) => a.id));
    const existingSubIds = new Set(existing.subLocations.map((s) => s.id));
    const existingCatIds = new Set(existing.categories.map((c) => c.id));
    const existingDistIds = new Set(existing.districts.map((d) => d.id));
    const existingSvcIds = new Set(existing.services.map((s) => s.id));
    const existingItinIds = new Set(existing.itineraries.map((i) => i.id));

    const batch = writeBatch(db);
    let addedCount = 0;

    for (const c of SEED_CATEGORIES) {
      if (!existingCatIds.has(c.id)) {
        batch.set(doc(db, 'categories', c.id), c);
        addedCount++;
      }
    }
    for (const d of SEED_DISTRICTS) {
      if (!existingDistIds.has(d.id)) {
        batch.set(doc(db, 'districts', d.id), d);
        addedCount++;
      }
    }
    for (const dest of SEED_DESTINATIONS) {
      if (!existingDestIds.has(dest.id)) {
        batch.set(doc(db, 'destinations', dest.id), dest);
        addedCount++;
      }
    }
    for (const act of SEED_ACTIVITIES) {
      if (!existingActIds.has(act.id)) {
        batch.set(doc(db, 'activities', act.id), act);
        addedCount++;
      }
    }
    for (const sub of SEED_SUBLOCATIONS) {
      if (!existingSubIds.has(sub.id)) {
        batch.set(doc(db, 'subLocations', sub.id), sub);
        addedCount++;
      }
    }
    for (const svc of SEED_SERVICES) {
      if (!existingSvcIds.has(svc.id)) {
        batch.set(doc(db, 'services', svc.id), svc);
        addedCount++;
      }
    }
    for (const itin of SEED_ITINERARIES) {
      if (!existingItinIds.has(itin.id)) {
        batch.set(doc(db, 'itineraries', itin.id), itin);
        addedCount++;
      }
    }

    const anSnap = await getDoc(doc(db, 'analytics', 'overview'));
    if (!anSnap.exists()) {
      batch.set(doc(db, 'analytics', 'overview'), SEED_ANALYTICS);
      addedCount++;
    }

    if (addedCount > 0) {
      await batch.commit();
    }
    return addedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_missing_battambang');
  }
}

export async function seedBattambangDatabase() {
  try {
    const batch = writeBatch(db);
    for (const c of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', c.id), c, { merge: true });
    }
    for (const d of SEED_DISTRICTS) {
      batch.set(doc(db, 'districts', d.id), d, { merge: true });
    }
    for (const dest of SEED_DESTINATIONS) {
      batch.set(doc(db, 'destinations', dest.id), dest, { merge: true });
    }
    for (const act of SEED_ACTIVITIES) {
      batch.set(doc(db, 'activities', act.id), act, { merge: true });
    }
    for (const sub of SEED_SUBLOCATIONS) {
      batch.set(doc(db, 'subLocations', sub.id), sub, { merge: true });
    }
    for (const svc of SEED_SERVICES) {
      batch.set(doc(db, 'services', svc.id), svc, { merge: true });
    }
    for (const itin of SEED_ITINERARIES) {
      batch.set(doc(db, 'itineraries', itin.id), itin, { merge: true });
    }
    batch.set(doc(db, 'analytics', 'overview'), SEED_ANALYTICS, { merge: true });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_battambang');
  }
}

export async function recordDailyVisit(
  sessionId: string,
  path: string,
  device: 'mobile' | 'desktop'
): Promise<void> {
  if (typeof window === 'undefined') return;
  const cleanSid = sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (cleanSid.length < 4) return;
  const date = getCambodiaDateKey();
  if (!date) return;

  const storageKey = `tdl_visit_logged_${date}`;
  try {
    if (window.sessionStorage.getItem(storageKey) === cleanSid) return;
  } catch {
    // ignore storage errors
  }

  const visitId = `${date}_${cleanSid}`;
  const cleanPath = path.startsWith('/') ? path.slice(0, 120) : '/';
  const payload: VisitLog = {
    id: visitId,
    date,
    sessionId: cleanSid,
    path: cleanPath,
    device,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'visitLogs', visitId), payload);
    try {
      window.sessionStorage.setItem(storageKey, cleanSid);
    } catch {
      // ignore
    }
  } catch {
    // Already recorded for this session+date or offline — never block visitor browsing
    try {
      window.sessionStorage.setItem(storageKey, cleanSid);
    } catch {
      // ignore
    }
  }
}

export async function recordAuthEvent(
  userId: string,
  type: 'register' | 'login'
): Promise<void> {
  if (!userId) return;
  const date = getCambodiaDateKey();
  if (!date) return;

  const storageKey = `tdl_auth_${type}_${userId}_${date}`;
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage.getItem(storageKey) === '1') return;
    } catch {
      // ignore
    }
  }

  const eventId = `${date}_${userId}_${type}`;
  const ref = doc(db, 'authEvents', eventId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const payload: AuthEvent = {
        id: eventId,
        date,
        userId,
        type,
        createdAt: new Date().toISOString(),
      };
      await setDoc(ref, payload);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(storageKey, '1');
      } catch {
        // ignore
      }
    }
  } catch {
    // Non-blocking analytics — never break user sign-in
  }
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const ref = doc(db, 'users', firebaseUser.uid);
  const now = new Date().toISOString();
  try {
    const snap = await getDoc(ref);
    const isBootstrapAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    if (snap.exists()) {
      const existing = { id: snap.id, ...snap.data() } as UserProfile;
      const loginStampKey = `tdl_last_login_${firebaseUser.uid}_${getCambodiaDateKey()}`;
      let needsLoginStamp = true;
      if (typeof window !== 'undefined') {
        try {
          needsLoginStamp = window.sessionStorage.getItem(loginStampKey) !== '1';
        } catch {
          needsLoginStamp = true;
        }
      }

      if (isBootstrapAdmin && existing.role !== 'admin') {
        await updateDoc(ref, { role: 'admin', lastLoginAt: now });
        recordAuthEvent(firebaseUser.uid, 'login').catch(() => {});
        return { ...existing, role: 'admin', lastLoginAt: now };
      }

      if (needsLoginStamp) {
        updateDoc(ref, { lastLoginAt: now }).catch(() => {});
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(loginStampKey, '1');
          } catch {
            // ignore
          }
        }
      }
      recordAuthEvent(firebaseUser.uid, 'login').catch(() => {});
      return { ...existing, lastLoginAt: existing.lastLoginAt || now };
    }

    const newProfile: UserProfile = {
      id: firebaseUser.uid,
      displayName: firebaseUser.displayName || 'Explorer',
      photoURL: firebaseUser.photoURL || '',
      email: firebaseUser.email || '',
      preferredLanguage: 'km',
      role: isBootstrapAdmin ? 'admin' : 'visitor',
      createdAt: now,
      lastLoginAt: now,
    };
    await setDoc(ref, newProfile);
    recordAuthEvent(firebaseUser.uid, 'register').catch(() => {});
    recordAuthEvent(firebaseUser.uid, 'login').catch(() => {});
    return newProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function updateUserLanguage(uid: string, preferredLanguage: Language) {
  try {
    await updateDoc(doc(db, 'users', uid), { preferredLanguage });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeUserFavorites(
  userId: string,
  onChange: (items: Favorite[]) => void
): Unsubscribe {
  const q = query(collection(db, 'favorites'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Favorite));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'favorites')
  );
}

export async function toggleFavoriteInDb(
  userId: string,
  destinationId: string,
  currentlySaved: boolean
) {
  const favId = `${userId}_${destinationId}`;
  const ref = doc(db, 'favorites', favId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        id: favId,
        userId,
        destinationId,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `favorites/${favId}`);
  }
}

export async function fetchDestinationReviews(destinationId: string, currentUserId?: string) {
  try {
    const approvedSnap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('destinationId', '==', destinationId),
        where('status', '==', 'approved')
      )
    );
    const list = approvedSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Review);

    if (currentUserId) {
      const ownId = `${destinationId}_${currentUserId}`;
      const ownSnap = await getDoc(doc(db, 'reviews', ownId));
      if (ownSnap.exists()) {
        const ownRev = { id: ownSnap.id, ...ownSnap.data() } as Review;
        if (!list.some((r) => r.id === ownRev.id)) {
          list.unshift(ownRev);
        }
      }
    }

    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    console.warn('Reviews fetch error:', err);
    return [];
  }
}

export async function fetchUserReviews(userId: string): Promise<Review[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'reviews'), where('userId', '==', userId))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Review)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function submitOrUpdateReview(
  review: Omit<Review, 'id' | 'helpfulCount' | 'helpfulBy' | 'status' | 'createdAt' | 'updatedAt'>,
  isEdit: boolean
) {
  const reviewId = `${review.destinationId}_${review.userId}`;
  const ref = doc(db, 'reviews', reviewId);
  const now = new Date().toISOString();
  try {
    if (isEdit) {
      await updateDoc(ref, {
        rating: review.rating,
        categories: review.categories,
        comment: review.comment,
        visitWith: review.visitWith,
        photos: review.photos,
        status: 'pending',
        updatedAt: now,
      });
    } else {
      await setDoc(ref, {
        ...review,
        id: reviewId,
        helpfulCount: 0,
        helpfulBy: [],
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function deleteReviewInDb(reviewId: string) {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function voteReviewHelpful(review: Review, userId: string) {
  const already = (review.helpfulBy || []).includes(userId);
  const nextBy = already
    ? review.helpfulBy.filter((u) => u !== userId)
    : [...(review.helpfulBy || []), userId];
  try {
    await updateDoc(doc(db, 'reviews', review.id), {
      helpfulBy: nextBy,
      helpfulCount: nextBy.length,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${review.id}`);
  }
}

export async function submitVisitorPhoto(payload: {
  destinationId: string;
  userId: string;
  userName: string;
  url: string;
  caption: string;
}) {
  try {
    await addDoc(collection(db, 'visitorPhotos'), {
      ...payload,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'visitorPhotos');
  }
}

export async function submitContentReport(payload: {
  targetType: 'review' | 'visitorPhoto';
  targetId: string;
  reporterId: string;
  reason: string;
}) {
  try {
    await addDoc(collection(db, 'reports'), {
      ...payload,
      status: 'open',
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function saveUserItinerary(itinerary: Omit<Itinerary, 'id'> & { id?: string }) {
  const now = new Date().toISOString();
  try {
    if (itinerary.id) {
      const ref = doc(db, 'itineraries', itinerary.id);
      await setDoc(ref, { ...itinerary, id: itinerary.id, updatedAt: now }, { merge: true });
      return itinerary.id;
    }
    const ref = doc(collection(db, 'itineraries'));
    await setDoc(ref, {
      ...itinerary,
      id: ref.id,
      createdAt: now,
      updatedAt: now,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'itineraries');
  }
}

export async function fetchUserItineraries(userId: string): Promise<Itinerary[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'itineraries'), where('ownerId', '==', userId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Itinerary);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'itineraries');
  }
}

export async function deleteItineraryInDb(itineraryId: string) {
  try {
    await deleteDoc(doc(db, 'itineraries', itineraryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `itineraries/${itineraryId}`);
  }
}

// --- Admin CRUD operations ---
export async function adminSaveDoc<T extends { id?: string }>(
  collectionName: string,
  data: T,
  explicitId?: string
): Promise<string> {
  try {
    const targetId = explicitId || data.id;
    if (targetId) {
      await setDoc(doc(db, collectionName, targetId), { ...data, id: targetId }, { merge: true });
      return targetId;
    }
    const created = await addDoc(collection(db, collectionName), data);
    await updateDoc(created, { id: created.id });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, collectionName);
  }
}

export async function adminDeleteDoc(collectionName: string, docId: string) {
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

export async function adminModerateReview(
  review: Review,
  nextStatus: 'approved' | 'rejected'
) {
  try {
    await updateDoc(doc(db, 'reviews', review.id), {
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    // Recalculate destination aggregate rating from approved reviews
    const approvedSnap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('destinationId', '==', review.destinationId),
        where('status', '==', 'approved')
      )
    );
    const approved = approvedSnap.docs.map((d) => d.data() as Review);
    const count = approved.length;
    const sum = approved.reduce((acc, r) => acc + Number(r.rating || 0), 0);
    const average = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;

    await updateDoc(doc(db, 'destinations', review.destinationId), {
      rating: { average, count },
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${review.id}`);
  }
}

export async function adminModerateVisitorPhoto(
  photoId: string,
  status: 'approved' | 'rejected'
) {
  try {
    await updateDoc(doc(db, 'visitorPhotos', photoId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `visitorPhotos/${photoId}`);
  }
}

export async function adminUpdateUserRole(userId: string, role: 'visitor' | 'admin') {
  try {
    await updateDoc(doc(db, 'users', userId), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: 'open' | 'resolved' | 'dismissed'
) {
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}
