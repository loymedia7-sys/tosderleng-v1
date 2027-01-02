import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  CloudOff,
  Copy,
  Download,
  Flag,
  Heart,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Share2,
  Sparkles,
  Star,
  ThumbsUp,
  Ticket,
  Trash2,
  Edit3,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { MiniLocationMap } from '../components/map/MiniLocationMap';
import { PhotoLightbox, type LightboxPhoto } from '../components/ui/PhotoLightbox';
import { ImageUploader } from '../components/ui/ImageUploader';
import { DestinationCard } from '../components/ui/DestinationCard';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import { getGoogleMapsDirectionsUrl, haversineDistanceKm, formatDistance } from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';
import {
  downloadDestinationOffline,
  isDestinationDownloadedOffline,
  removeDestinationOffline,
} from '../lib/offlineDestinations';
import { getOfflineDestinationBySlug, type OfflineDestinationRecord } from '../lib/offlineDb';
import {
  deleteReviewInDb,
  fetchDestinationReviews,
  submitContentReport,
  submitOrUpdateReview,
  submitVisitorPhoto,
  voteReviewHelpful,
} from '../services/firestoreService';
import type { Review, ReviewCategoryRatings } from '../types';

export const DestinationDetailPage: React.FC = () => {
  const { slug } = useParams();
  const {
    lang,
    firebaseUser,
    profile,
    signIn,
    destinations,
    activities,
    subLocations,
    categories,
    districts,
    services,
    visitorPhotos,
    isFavorited,
    toggleFavorite,
    showToast,
  } = useApp();

  const [offlineFallback, setOfflineFallback] = useState<OfflineDestinationRecord | null>(null);
  const [isOfflineSaved, setIsOfflineSaved] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);

  const liveDestination = destinations.find((d) => d.slug === slug);
  const destination = liveDestination || offlineFallback?.destination;
  const [reviews, setReviews] = useState<Review[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [catRatings, setCatRatings] = useState<ReviewCategoryRatings>({
    cleanliness: 5,
    accessibility: 4,
    facilities: 4,
    valueForMoney: 5,
  });
  const [visitWith, setVisitWith] = useState<Review['visitWith']>('family');
  const [comment, setComment] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Visitor photo submission modal
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [photoCaption, setPhotoCaption] = useState('');

  useEffect(() => {
    if (!slug) return;
    getOfflineDestinationBySlug(slug)
      .then((rec) => {
        setOfflineFallback(rec || null);
        if (rec) setIsOfflineSaved(true);
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (!destination) return;
    document.title = `${pickLocalized(destination.name, lang)} — តោះដើរលេង TosDerLeng`;
    isDestinationDownloadedOffline(destination.id).then(setIsOfflineSaved).catch(() => {});
    fetchDestinationReviews(destination.id, firebaseUser?.uid)
      .then(setReviews)
      .catch(() => {});
  }, [destination, firebaseUser?.uid, lang]);

  const ownReview = useMemo(
    () => (firebaseUser ? reviews.find((r) => r.userId === firebaseUser.uid) : undefined),
    [reviews, firebaseUser]
  );

  if (!destination) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-[#111E16]">
            {lang === 'km' ? 'រកមិនឃើញទីកន្លែងនេះទេ' : 'Destination not found'}
          </h1>
          <Link
            to="/explore"
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#054722] px-5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" /> {t('navExplore', lang)}
          </Link>
        </div>
      </AppShell>
    );
  }

  const category =
    categories.find((c) => c.id === destination.categoryId) || offlineFallback?.category;
  const district =
    districts.find((d) => d.id === destination.districtId) || offlineFallback?.district;
  const destActivities = liveDestination
    ? activities.filter((a) => a.destinationId === destination.id)
    : offlineFallback?.activities || [];
  const destSubLocations = liveDestination
    ? subLocations.filter((s) => s.destinationId === destination.id)
    : offlineFallback?.subLocations || [];
  const nearbyServices = services.filter(
    (s) =>
      s.destinationId === destination.id ||
      haversineDistanceKm(destination.location, s.location) <= 8
  );
  const approvedCommunityPhotos = visitorPhotos.filter(
    (p) => p.destinationId === destination.id && p.status === 'approved'
  );

  const allPhotos: LightboxPhoto[] = [
    {
      url: destination.coverImage,
      caption: pickLocalized(destination.name, lang),
      attribution: 'TosDerLeng',
    },
    ...(destination.gallery || [])
      .filter((g) => g.url !== destination.coverImage)
      .sort((a, b) => a.order - b.order)
      .map((g) => ({ url: g.url, caption: g.caption, attribution: g.attribution })),
    ...approvedCommunityPhotos.map((vp) => ({
      url: vp.url,
      caption: vp.caption,
      attribution: vp.userName,
    })),
  ];

  const relatedPlaces = destinations
    .filter((d) => d.id !== destination.id)
    .map((d) => ({
      dest: d,
      distKm: haversineDistanceKm(destination.location, d.location),
    }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 4);

  const saved = isFavorited(destination.id);
  const directionsUrl = getGoogleMapsDirectionsUrl(destination.location);

  const handleShare = async () => {
    const shareData = {
      title: pickLocalized(destination.name, lang),
      text: pickLocalized(destination.description, lang).slice(0, 120),
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to copy
      }
    }
    await navigator.clipboard?.writeText(window.location.href);
    showToast(t('copied', lang));
  };

  const openEditOrNewReview = async () => {
    if (!firebaseUser) {
      const u = await signIn();
      if (!u) return;
    }
    if (ownReview) {
      setRating(ownReview.rating);
      setCatRatings(ownReview.categories);
      setVisitWith(ownReview.visitWith);
      setComment(ownReview.comment);
      setReviewPhotos(ownReview.photos || []);
    }
    setShowReviewForm(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    let user = firebaseUser;
    if (!user) {
      user = await signIn();
      if (!user) return;
    }
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      await submitOrUpdateReview(
        {
          destinationId: destination.id,
          userId: user.uid,
          userName: profile?.displayName || user.displayName || 'Explorer',
          userPhoto: profile?.photoURL || user.photoURL || '',
          rating,
          categories: catRatings,
          comment: comment.trim(),
          visitWith,
          photos: reviewPhotos,
        },
        Boolean(ownReview)
      );
      const updated = await fetchDestinationReviews(destination.id, user.uid);
      setReviews(updated);
      setShowReviewForm(false);
      showToast(
        lang === 'km'
          ? 'បានផ្ញើការវាយតម្លៃ! កំពុងរង់ចាំការអនុម័តពី Admin។'
          : 'Review submitted! It will appear publicly after admin approval.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteOwnReview = async (reviewId: string) => {
    await deleteReviewInDb(reviewId);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    showToast(lang === 'km' ? 'បានលុបមតិរបស់អ្នក' : 'Review deleted');
  };

  const handleHelpful = async (rev: Review) => {
    let user = firebaseUser;
    if (!user) {
      user = await signIn();
      if (!user) return;
    }
    await voteReviewHelpful(rev, user.uid);
    const updated = await fetchDestinationReviews(destination.id, user.uid);
    setReviews(updated);
  };

  const handleReportReview = async (reviewId: string) => {
    let user = firebaseUser;
    if (!user) {
      user = await signIn();
      if (!user) return;
    }
    const reason = window.prompt(
      lang === 'km' ? 'មូលហេតុនៃការរាយការណ៍មតិនេះ៖' : 'Reason for reporting this review:'
    );
    if (!reason || !reason.trim()) return;
    await submitContentReport({
      targetType: 'review',
      targetId: reviewId,
      reporterId: user.uid,
      reason: reason.trim(),
    });
    showToast(lang === 'km' ? 'បានរាយការណ៍ទៅកាន់ Admin' : 'Report sent for moderation');
  };

  const handleVisitorPhotoUploaded = async (urls: string[]) => {
    let user = firebaseUser;
    if (!user) {
      user = await signIn();
      if (!user) return;
    }
    for (const url of urls) {
      await submitVisitorPhoto({
        destinationId: destination.id,
        userId: user.uid,
        userName: profile?.displayName || user.displayName || 'Explorer',
        url,
        caption: photoCaption.trim() || pickLocalized(destination.name, lang),
      });
    }
    setPhotoCaption('');
    setShowPhotoUpload(false);
    showToast(
      lang === 'km'
        ? 'បានផ្ញើរូបភាព! កំពុងរង់ចាំការអនុម័ត។'
        : 'Photo submitted for gallery approval!'
    );
  };

  // Star distribution from approved reviews (or fallback synthetic breakdown matching average)
  const approvedReviews = reviews.filter((r) => r.status === 'approved');
  const distCounts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: approvedReviews.filter((r) => Math.round(r.rating) === star).length,
  }));

  const mapMarkers = [
    {
      id: destination.id,
      label: pickLocalized(destination.name, lang),
      latitude: destination.location.latitude,
      longitude: destination.location.longitude,
      kind: 'main' as const,
    },
    ...destSubLocations.map((sub) => ({
      id: sub.id,
      label: pickLocalized(sub.name, lang),
      latitude: sub.location.latitude,
      longitude: sub.location.longitude,
      kind: 'sub' as const,
    })),
  ];

  return (
    <AppShell>
      {/* Hero Cover */}
      <div className="relative h-[320px] w-full overflow-hidden bg-[#022B13] sm:h-[420px]">
        <img
          src={getOptimizedImageUrl(destination.coverImage, { width: 1600 })}
          alt={pickLocalized(destination.name, lang)}
          onClick={() => setLightboxIdx(0)}
          className="h-full w-full cursor-pointer object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30" />

        <div className="absolute left-4 right-4 top-4 mx-auto flex max-w-7xl items-center justify-between">
          <Link
            to="/explore"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={savingOffline}
              onClick={async () => {
                setSavingOffline(true);
                try {
                  if (isOfflineSaved) {
                    await removeDestinationOffline(destination.id);
                    setIsOfflineSaved(false);
                    showToast(
                      lang === 'km'
                        ? 'បានដកចេញពីទិន្នន័យអហ្វឡាញ'
                        : 'Removed from offline storage'
                    );
                  } else {
                    await downloadDestinationOffline({
                      destination,
                      activities: destActivities,
                      subLocations: destSubLocations,
                      category,
                      district,
                    });
                    setIsOfflineSaved(true);
                    showToast(
                      lang === 'km'
                        ? 'បានទាញយកទីកន្លែង និងរូបភាពសម្រាប់ប្រើអហ្វឡាញ!'
                        : 'Destination & photos saved for offline use!'
                    );
                  }
                } finally {
                  setSavingOffline(false);
                }
              }}
              className={`flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold backdrop-blur transition ${
                isOfflineSaved
                  ? 'bg-[#054722]/90 text-[#F5C400]'
                  : 'bg-black/45 text-white hover:bg-black/70'
              }`}
              aria-label={lang === 'km' ? 'រក្សាទុកអហ្វឡាញ' : 'Save Offline'}
            >
              {isOfflineSaved ? (
                <CloudOff className="h-4 w-4" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {savingOffline
                  ? lang === 'km'
                    ? 'កំពុងទាញ...'
                    : 'Saving...'
                  : isOfflineSaved
                  ? lang === 'km'
                    ? 'មានអហ្វឡាញ'
                    : 'Offline Ready'
                  : lang === 'km'
                  ? 'ទុកអហ្វឡាញ'
                  : 'Save Offline'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
              aria-label={t('share', lang)}
            >
              <Share2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => toggleFavorite(destination.id)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
              aria-label={t('save', lang)}
            >
              <Heart className={`h-5 w-5 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>
        </div>

        <div className="absolute bottom-5 left-0 right-0 mx-auto max-w-7xl px-4 text-white lg:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {category && (
              <Link
                to={`/categories/${category.slug}`}
                className="rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: category.color }}
              >
                {pickLocalized(category.name, lang)}
              </Link>
            )}
            {district && (
              <Link
                to={`/districts/${district.slug}`}
                className="inline-flex items-center gap-1 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold backdrop-blur"
              >
                <MapPin className="h-3.5 w-3.5 text-[#F5C400]" />
                {pickLocalized(district.name, lang)}
              </Link>
            )}
          </div>
          <h1 className="mt-2.5 break-words text-2xl font-extrabold leading-snug tracking-normal sm:text-4xl">
            {pickLocalized(destination.name, lang)}
          </h1>
          <p className="mt-0.5 truncate text-xs font-medium text-white/85">
            {lang === 'km' ? destination.name.en : destination.name.km}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5C400] px-2.5 py-0.5 font-extrabold text-[#022B13]">
                <Star className="h-3.5 w-3.5 fill-[#022B13]" />
                {destination.rating.average.toFixed(1)}
              </span>
              <span className="text-xs text-white/90">
                ({destination.rating.count} {t('reviewsCount', lang)})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIdx(0)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/20 px-3 text-xs font-bold text-white backdrop-blur transition hover:bg-white/30 sm:min-h-[40px] sm:px-3.5"
            >
              <ImageIcon className="h-4 w-4 text-[#F5C400]" />
              {allPhotos.length} {lang === 'km' ? 'រូបភាព' : 'Photos'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:gap-6 sm:py-6 lg:grid-cols-3 lg:px-6 lg:pb-10">
        <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-2">
          {/* Photo Gallery Strip */}
          <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="min-w-0 truncate text-base font-extrabold text-[#111E16]">
                {lang === 'km' ? 'កម្រងរូបភាព' : 'Photo Gallery'}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  if (!firebaseUser) {
                    const u = await signIn();
                    if (!u) return;
                  }
                  setShowPhotoUpload((v) => !v);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#F2F9F4] px-3 py-1.5 text-xs font-bold text-[#054722] hover:bg-[#E5F3EA]"
              >
                <Camera className="h-3.5 w-3.5" />
                {lang === 'km' ? 'បន្ថែមរូបភាព' : 'Add Photo'}
              </button>
            </div>

            {showPhotoUpload && (
              <div className="mb-4 space-y-2.5 rounded-xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]">
                <input
                  type="text"
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder={lang === 'km' ? 'ពិពណ៌នាខ្លីអំពីរូបភាព...' : 'Short photo caption...'}
                  className="h-10 w-full rounded-lg bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <ImageUploader
                  folder="tosderleng/visitor-photos"
                  label={lang === 'km' ? 'បង្ហោះរូបភាពរបស់អ្នក' : 'Upload your visitor photo'}
                  onUploaded={handleVisitorPhotoUploaded}
                  compact
                />
              </div>
            )}

            <div className="no-scrollbar flex max-w-full gap-2.5 overflow-x-auto pb-1">
              {allPhotos.map((p, idx) => (
                <button
                  key={`${p.url}-${idx}`}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="relative h-22 w-28 shrink-0 overflow-hidden rounded-xl bg-[#E5F3EA] ring-1 ring-[#E6E0D0] sm:h-24 sm:w-32"
                >
                  <img
                    src={getOptimizedImageUrl(p.url, { width: 400 })}
                    alt={p.caption || 'Gallery photo'}
                    loading="lazy"
                    className="h-full w-full object-cover transition hover:scale-105"
                  />
                </button>
              ))}
            </div>
          </section>

          {/* About & Highlights */}
          <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
            <h2 className="text-base font-extrabold text-[#111E16] sm:text-lg">{t('aboutPlace', lang)}</h2>
            <p className="mt-2.5 break-words text-sm leading-relaxed text-[#43564A]">
              {pickLocalized(destination.description, lang)}
            </p>

            {destination.highlights && destination.highlights.length > 0 && (
              <div className="mt-4 sm:mt-5">
                <h3 className="text-sm font-bold text-[#054722]">{t('highlights', lang)}</h3>
                <ul className="mt-2.5 space-y-2">
                  {destination.highlights.map((hl, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[#111E16]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F763C] sm:h-4.5 sm:w-4.5" />
                      <span className="min-w-0 flex-1 break-words">{pickLocalized(hl, lang)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Sub-Locations Inside Destination */}
          {destSubLocations.length > 0 && (
            <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 truncate text-base font-extrabold text-[#111E16] sm:text-lg">
                  {t('subLocations', lang)}
                </h2>
                <span className="shrink-0 rounded-full bg-[#FEF6D6] px-2.5 py-0.5 text-[11px] font-bold text-[#054722] sm:text-xs">
                  {destSubLocations.length} POIs
                </span>
              </div>
              <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-3.5">
                {destSubLocations.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E5F3EA]">
                      {sub.images[0] ? (
                        <img
                          src={getOptimizedImageUrl(sub.images[0], { width: 560 })}
                          alt={pickLocalized(sub.name, lang)}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#054722]/40">
                          <MapPin className="h-7 w-7" />
                        </div>
                      )}
                      {sub.distanceMeters ? (
                        <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm sm:bottom-2 sm:left-2 sm:text-[11px]">
                          <MapPin className="h-2.5 w-2.5 text-[#F5C400] sm:h-3 sm:w-3" />
                          {sub.distanceMeters} m
                        </span>
                      ) : null}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3.5">
                      <h3 className="line-clamp-2 text-[13px] font-extrabold leading-snug text-[#111E16] sm:text-sm">
                        {pickLocalized(sub.name, lang)}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6C8073] sm:text-xs">
                        {pickLocalized(sub.description, lang)}
                      </p>
                      <div className="mt-auto border-t border-[#E6E0D0]/70 pt-2 sm:pt-2.5">
                        <a
                          href={getGoogleMapsDirectionsUrl(sub.location)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-xl bg-[#054722] px-2 text-[11px] font-bold text-white transition hover:bg-[#0A5E2E] sm:min-h-[38px] sm:text-xs"
                        >
                          <Navigation className="h-3 w-3 shrink-0 text-[#F5C400] sm:h-3.5 sm:w-3.5" />
                          <span className="truncate">{t('directions', lang)}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Activities */}
          {destActivities.length > 0 && (
            <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
              <h2 className="text-base font-extrabold text-[#111E16] sm:text-lg">{t('thingsToDo', lang)}</h2>
              <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {destActivities.map((act) => (
                  <Link
                    key={act.id}
                    to={`/activities/${act.slug}`}
                    className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0] transition hover:ring-[#054722]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E5F3EA]">
                      {act.coverImage ? (
                        <img
                          src={getOptimizedImageUrl(act.coverImage, { width: 480 })}
                          alt={pickLocalized(act.name, lang)}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#054722]/40">
                          <ImageIcon className="h-7 w-7" />
                        </div>
                      )}
                      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm sm:bottom-2 sm:right-2 sm:text-[11px]">
                        <Clock className="h-3 w-3 text-[#F5C400]" />
                        {act.durationMinutes} {t('minutes', lang)}
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3.5">
                      <h3 className="line-clamp-2 text-[13px] font-extrabold leading-snug text-[#111E16] group-hover:text-[#054722] sm:text-sm">
                        {pickLocalized(act.name, lang)}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6C8073] sm:text-xs">
                        {pickLocalized(act.description, lang)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Map & Exact Coordinates */}
          <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#111E16] sm:text-lg">
                {lang === 'km' ? 'ទីតាំងលើផែនទី' : 'Location & Sub-Locations Map'}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(
                    `${destination.location.latitude}, ${destination.location.longitude}`
                  );
                  showToast(lang === 'km' ? 'បានចម្លងកូអរដោណេ!' : 'Coordinates copied!');
                }}
                className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[#FAF9F5] px-2.5 py-1 text-[11px] font-semibold text-[#43564A] ring-1 ring-[#E6E0D0] sm:text-xs"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {destination.location.latitude.toFixed(4)}, {destination.location.longitude.toFixed(4)}
                </span>
              </button>
            </div>
            <MiniLocationMap center={destination.location} markers={mapMarkers} heightClass="h-64 sm:h-72" />
            {destination.location.address && (
              <p className="mt-2.5 break-words text-xs text-[#6C8073]">{destination.location.address}</p>
            )}
          </section>

          {/* Reviews & Ratings Section */}
          <section className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#111E16] sm:text-lg">{t('reviewsTitle', lang)}</h2>
                <p className="text-xs text-[#6C8073]">
                  {destination.rating.average.toFixed(1)} ★ ({destination.rating.count}{' '}
                  {t('reviewsCount', lang)})
                </p>
              </div>
              <button
                type="button"
                onClick={openEditOrNewReview}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#054722] px-3.5 text-xs font-bold text-white shadow-sm hover:bg-[#0A5E2E] sm:min-h-[44px] sm:px-4"
              >
                <Star className="h-4 w-4 text-[#F5C400]" />
                {ownReview
                  ? lang === 'km'
                    ? 'កែសម្រួលមតិរបស់អ្នក'
                    : 'Edit Your Review'
                  : t('writeReview', lang)}
              </button>
            </div>

            {/* Rating Distribution */}
            <div className="mt-4 grid gap-4 rounded-2xl bg-[#FAF9F5] p-3.5 sm:grid-cols-2 sm:p-4">
              <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                <div className="shrink-0 text-center">
                  <div className="text-3xl font-extrabold text-[#054722] sm:text-4xl">
                    {destination.rating.average.toFixed(1)}
                  </div>
                  <div className="mt-1 flex justify-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                          s <= Math.round(destination.rating.average)
                            ? 'fill-[#F5C400] text-[#F5C400]'
                            : 'text-[#D7D2C5]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  {distCounts.map((row) => {
                    const pct =
                      approvedReviews.length > 0
                        ? Math.round((row.count / approvedReviews.length) * 100)
                        : row.star === 5
                        ? 68
                        : row.star === 4
                        ? 24
                        : row.star === 3
                        ? 6
                        : 2;
                    return (
                      <div key={row.star} className="flex items-center gap-2 text-[11px]">
                        <span className="w-4 shrink-0 font-bold">{row.star}★</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E6E0D0]">
                          <div
                            className="h-full rounded-full bg-[#054722]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid min-w-0 grid-cols-2 gap-2 text-xs">
                {[
                  { label: t('cleanliness', lang), val: '4.6' },
                  { label: t('accessibility', lang), val: '4.5' },
                  { label: t('facilities', lang), val: '4.4' },
                  { label: t('valueForMoney', lang), val: '4.8' },
                ].map((c) => (
                  <div key={c.label} className="min-w-0 rounded-xl bg-white p-2.5 ring-1 ring-[#E6E0D0]">
                    <div className="truncate text-[11px] text-[#6C8073]">{c.label}</div>
                    <div className="mt-0.5 text-sm font-extrabold text-[#054722]">{c.val} / 5</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Review Submission Form */}
            {showReviewForm && (
              <form
                onSubmit={handleSubmitReview}
                className="mt-4 space-y-4 rounded-2xl border border-[#054722]/25 bg-[#F2F9F4] p-4"
              >
                <div>
                  <label className="text-xs font-bold text-[#054722]">
                    {t('overallExperience', lang)}
                  </label>
                  <div className="mt-1.5 flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setRating(s)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-[#E6E0D0]"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            s <= rating ? 'fill-[#F5C400] text-[#F5C400]' : 'text-[#D7D2C5]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Category Ratings */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {(
                    [
                      ['cleanliness', t('cleanliness', lang)],
                      ['accessibility', t('accessibility', lang)],
                      ['facilities', t('facilities', lang)],
                      ['valueForMoney', t('valueForMoney', lang)],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block">
                      <span className="font-semibold text-[#43564A]">{label}</span>
                      <select
                        value={catRatings[key]}
                        onChange={(e) =>
                          setCatRatings((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                        }
                        className="mt-1 h-10 w-full rounded-lg bg-white px-2.5 ring-1 ring-[#E6E0D0]"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} ★
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#43564A]">
                    {lang === 'km' ? 'ដំណើរកម្សាន្តជាមួយ' : 'Visited with'}
                  </label>
                  <select
                    value={visitWith}
                    onChange={(e) => setVisitWith(e.target.value as Review['visitWith'])}
                    className="mt-1 h-10 w-full rounded-lg bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  >
                    <option value="family">{lang === 'km' ? 'គ្រួសារ' : 'Family'}</option>
                    <option value="friends">{lang === 'km' ? 'មិត្តភក្តិ' : 'Friends'}</option>
                    <option value="couple">{lang === 'km' ? 'គូស្នេហ៍' : 'Couple'}</option>
                    <option value="solo">{lang === 'km' ? 'ម្នាក់ឯង' : 'Solo'}</option>
                    <option value="group">{lang === 'km' ? 'ក្រុមទេសចរណ៍' : 'Tour Group'}</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#43564A]">
                    {lang === 'km' ? 'បទពិសោធន៍របស់អ្នក' : 'Your experience'}
                  </label>
                  <textarea
                    required
                    maxLength={2000}
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      lang === 'km'
                        ? 'ចែករំលែកបទពិសោធន៍ និងព័ត៌មានមានប្រយោជន៍សម្រាប់អ្នកទេសចរផ្សេងទៀត...'
                        : 'Share tips, atmosphere, and highlights for fellow visitors...'
                    }
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm ring-1 ring-[#E6E0D0]"
                  />
                </div>

                <div>
                  <ImageUploader
                    folder="tosderleng/reviews"
                    label={lang === 'km' ? 'បន្ថែមរូបភាព (ស្រេចចិត្ត)' : 'Attach photos (optional)'}
                    multiple
                    compact
                    onUploaded={(urls) => setReviewPhotos((p) => [...p, ...urls])}
                  />
                  {reviewPhotos.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {reviewPhotos.map((u, i) => (
                        <img
                          key={i}
                          src={getOptimizedImageUrl(u, { width: 160 })}
                          alt="Review attachment"
                          className="h-14 w-14 rounded-lg object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="min-h-[44px] flex-1 rounded-xl bg-[#054722] text-sm font-bold text-white disabled:opacity-60"
                  >
                    {submittingReview
                      ? '...'
                      : lang === 'km'
                      ? 'ផ្ញើការវាយតម្លៃ'
                      : 'Submit Review'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReviewForm(false)}
                    className="min-h-[44px] rounded-xl bg-white px-4 text-sm font-semibold text-[#43564A] ring-1 ring-[#E6E0D0]"
                  >
                    {lang === 'km' ? 'បោះបង់' : 'Cancel'}
                  </button>
                </div>
              </form>
            )}

            {/* Review Cards */}
            <div className="mt-5 space-y-3.5">
              {reviews.length === 0 ? (
                <p className="rounded-xl bg-[#FAF9F5] p-5 text-center text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'មិនទាន់មានមតិអ្នកទេសចរនៅឡើយទេ — ក្លាយជាអ្នកដំបូងដែលចែករំលែក!'
                    : 'No visitor reviews yet — be the first to share your experience!'}
                </p>
              ) : (
                reviews.map((rev) => {
                  const isOwn = firebaseUser?.uid === rev.userId;
                  const voted = firebaseUser
                    ? (rev.helpfulBy || []).includes(firebaseUser.uid)
                    : false;
                  return (
                    <div
                      key={rev.id}
                      className="min-w-0 overflow-hidden rounded-2xl bg-[#FAF9F5] p-3.5 ring-1 ring-[#E6E0D0] sm:p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {rev.userPhoto ? (
                            <img
                              src={rev.userPhoto}
                              alt={rev.userName}
                              className="h-9 w-9 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#054722] text-xs font-bold text-white">
                              {rev.userName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#111E16]">{rev.userName}</div>
                            <div className="flex items-center gap-2 text-[11px] text-[#6C8073]">
                              <span>{'★'.repeat(Math.round(rev.rating))}</span>
                              <span>•</span>
                              <span className="capitalize">{rev.visitWith}</span>
                            </div>
                          </div>
                        </div>

                        {rev.status === 'pending' && (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                            {t('pendingApproval', lang)}
                          </span>
                        )}
                      </div>

                      <p className="mt-2.5 break-words text-sm text-[#43564A]">{rev.comment}</p>

                      {rev.photos && rev.photos.length > 0 && (
                        <div className="no-scrollbar mt-2.5 flex max-w-full gap-2 overflow-x-auto">
                          {rev.photos.map((pu, idx) => (
                            <img
                              key={idx}
                              src={getOptimizedImageUrl(pu, { width: 280 })}
                              alt="Visitor review"
                              className="h-20 w-24 shrink-0 rounded-xl object-cover"
                            />
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D0]/70 pt-2.5 text-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleHelpful(rev)}
                            className={`inline-flex items-center gap-1 font-semibold ${
                              voted ? 'text-[#054722]' : 'text-[#6C8073]'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                            <span>
                              {lang === 'km' ? 'មានប្រយោជន៍' : 'Helpful'} ({rev.helpfulCount || 0})
                            </span>
                          </button>

                          {!isOwn && (
                            <button
                              type="button"
                              onClick={() => handleReportReview(rev.id)}
                              className="inline-flex items-center gap-1 text-[#6C8073] hover:text-rose-600"
                            >
                              <Flag className="h-3.5 w-3.5" />
                              <span>{lang === 'km' ? 'រាយការណ៍' : 'Report'}</span>
                            </button>
                          )}
                        </div>

                        {isOwn && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={openEditOrNewReview}
                              className="inline-flex items-center gap-1 font-semibold text-[#054722]"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> {lang === 'km' ? 'កែ' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOwnReview(rev.id)}
                              className="inline-flex items-center gap-1 font-semibold text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> {lang === 'km' ? 'លុប' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right Sidebar: Visitor Info, Actions & Nearby Services */}
        <aside className="min-w-0 space-y-5">
          {/* Desktop Primary Action Card */}
          <div className="hidden space-y-2.5 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0] lg:block">
            <Link
              to={`/navigate/${destination.slug}`}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#054722] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0A5E2E]"
            >
              <Navigation className="h-4.5 w-4.5 text-[#F5C400]" />
              <span>{lang === 'km' ? 'បង្ហាញផ្លូវ (Go Direct)' : 'Go Direct'}</span>
            </Link>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#FEF6D6] text-xs font-bold text-[#054722] transition hover:bg-[#F5C400]/40"
            >
              <span>{lang === 'km' ? 'បើកក្នុង Google Maps' : 'Open in Google Maps'}</span>
            </a>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => toggleFavorite(destination.id)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF9F5] text-xs font-bold text-[#111E16] ring-1 ring-[#E6E0D0] hover:bg-[#E5F3EA]"
              >
                <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
                {saved ? t('saved', lang) : t('save', lang)}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF9F5] text-xs font-bold text-[#111E16] ring-1 ring-[#E6E0D0] hover:bg-[#E5F3EA]"
              >
                <Share2 className="h-4 w-4" />
                {t('share', lang)}
              </button>
            </div>
          </div>

          {/* Visitor Info Card */}
          <div className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
            <h2 className="text-base font-extrabold text-[#111E16]">{t('visitorInfo', lang)}</h2>
            <dl className="mt-3.5 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#054722]" />
                <div className="min-w-0 flex-1">
                  <dt className="font-bold text-[#111E16]">
                    {lang === 'km' ? 'ម៉ោងបើកដំណើរការ' : 'Opening Hours'}
                  </dt>
                  <dd className="break-words text-[#43564A]">
                    {pickLocalized(destination.visitorInfo.openingHours, lang)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-[#054722]" />
                <div className="min-w-0 flex-1">
                  <dt className="font-bold text-[#111E16]">
                    {lang === 'km' ? 'តម្លៃសំបុត្រចូល' : 'Entrance Fee'}
                  </dt>
                  <dd className="break-words text-[#43564A]">
                    {lang === 'km'
                      ? `ភ្ញៀវជាតិ: ${destination.visitorInfo.entranceFee.local}`
                      : `Local: ${destination.visitorInfo.entranceFee.local}`}
                  </dd>
                  <dd className="break-words text-[#43564A]">
                    {lang === 'km'
                      ? `ភ្ញៀវអន្តរជាតិ: ${destination.visitorInfo.entranceFee.foreigner}`
                      : `International: ${destination.visitorInfo.entranceFee.foreigner}`}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#054722]" />
                <div className="min-w-0 flex-1">
                  <dt className="font-bold text-[#111E16]">
                    {lang === 'km' ? 'រយៈពេលទស្សនាណែនាំ' : 'Recommended Duration'}
                  </dt>
                  <dd className="text-[#43564A]">
                    ~{destination.visitorInfo.estimatedVisitMinutes} {t('minutes', lang)}
                  </dd>
                </div>
              </div>
            </dl>

            {destination.visitorInfo.facilities.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F2EFE6] pt-3">
                {destination.visitorInfo.facilities.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-lg bg-[#F2F9F4] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#054722]"
                  >
                    {fac.replace('-', ' ')}
                  </span>
                ))}
              </div>
            )}

            {destination.visitorInfo.tips && (
              <div className="mt-4 break-words rounded-xl bg-[#FEF6D6] p-3 text-xs leading-relaxed text-[#111E16]">
                <span className="font-bold text-[#054722]">
                  {lang === 'km' ? 'គន្លឹះទេសចរណ៍៖ ' : 'Local Tip: '}
                </span>
                {pickLocalized(destination.visitorInfo.tips, lang)}
              </div>
            )}
          </div>

          {/* Nearby Services */}
          {nearbyServices.length > 0 && (
            <div className="min-w-0 overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
              <h2 className="text-base font-extrabold text-[#111E16]">{t('nearbyServices', lang)}</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                {nearbyServices.slice(0, 4).map((svc) => {
                  const km = haversineDistanceKm(destination.location, svc.location);
                  return (
                    <div
                      key={svc.id}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#111E16]">
                          {pickLocalized(svc.name, lang)}
                        </div>
                        <div className="truncate text-[11px] text-[#6C8073]">
                          {formatDistance(km, lang)} • {svc.priceRange || svc.openingHours}
                        </div>
                      </div>
                      <a
                        href={getGoogleMapsDirectionsUrl(svc.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#054722] text-white"
                        aria-label="Directions"
                      >
                        <Navigation className="h-4 w-4 text-[#F5C400]" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Related Nearby Destinations */}
      <section className="mx-auto max-w-7xl px-4 pb-20 lg:px-6 lg:pb-12">
        <h2 className="mb-3.5 text-lg font-extrabold text-[#111E16] sm:mb-4 sm:text-xl">
          {t('relatedPlaces', lang)}
        </h2>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {relatedPlaces.map(({ dest, distKm }) => (
            <DestinationCard key={dest.id} destination={dest} distanceKm={distKm} />
          ))}
        </div>
      </section>

      {/* Mobile Sticky Action Bar (Above Bottom Nav) */}
      <div className="fixed inset-x-0 bottom-[66px] z-40 border-t border-[#E6E0D0] bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <Link
            to={`/navigate/${destination.slug}`}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#054722] text-sm font-extrabold text-white shadow-sm"
          >
            <Navigation className="h-4.5 w-4.5 text-[#F5C400]" />
            <span>{lang === 'km' ? 'បង្ហាញផ្លូវ (Go Direct)' : 'Go Direct'}</span>
          </Link>
          <button
            type="button"
            onClick={() => toggleFavorite(destination.id)}
            className="flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0]"
            aria-label={t('save', lang)}
          >
            <Heart className={`h-5 w-5 ${saved ? 'fill-rose-500 text-rose-500' : 'text-[#054722]'}`} />
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0]"
            aria-label={t('share', lang)}
          >
            <Share2 className="h-5 w-5 text-[#054722]" />
          </button>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxIdx !== null && (
        <PhotoLightbox
          photos={allPhotos}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </AppShell>
  );
};
