import React, { useEffect, useState } from 'react';
import { Check, Database, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import { ImageUploader } from '../../components/ui/ImageUploader';
import {
  adminDeleteDoc,
  adminModerateReview,
  adminModerateVisitorPhoto,
  adminSaveDoc,
  adminUpdateReportStatus,
  adminUpdateUserRole,
  DEFAULT_SITE_SETTINGS,
  fetchAllAdminCatalog,
  saveSiteSettings,
  seedBattambangDatabase,
  seedMissingBattambangData,
} from '../../services/firestoreService';
import { getOptimizedImageUrl } from '../../lib/cloudinary';
import { BATTAMBANG_CENTER } from '../../lib/geo';
import type {
  Activity,
  Category,
  ContentReport,
  Destination,
  District,
  Itinerary,
  Review,
  ServiceItem,
  SubLocation,
  UserProfile,
  VisitorPhoto,
} from '../../types';

type AdminSection =
  | 'activities'
  | 'sub-locations'
  | 'categories'
  | 'districts'
  | 'food'
  | 'accommodations'
  | 'itineraries'
  | 'reviews'
  | 'gallery'
  | 'users'
  | 'settings';

export const AdminCollectionsPage: React.FC<{ section: AdminSection }> = ({ section }) => {
  const { siteSettings, refreshCatalog, showToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [heroImage, setHeroImage] = useState(siteSettings.heroImage);
  const [heroTitleKm, setHeroTitleKm] = useState(siteSettings.heroTitleKm || '');
  const [heroTitleEn, setHeroTitleEn] = useState(siteSettings.heroTitleEn || '');
  const [heroSubtitleKm, setHeroSubtitleKm] = useState(siteSettings.heroSubtitleKm || '');
  const [heroSubtitleEn, setHeroSubtitleEn] = useState(siteSettings.heroSubtitleEn || '');
  const [savingHero, setSavingHero] = useState(false);

  useEffect(() => {
    setHeroImage(siteSettings.heroImage);
    setHeroTitleKm(siteSettings.heroTitleKm || '');
    setHeroTitleEn(siteSettings.heroTitleEn || '');
    setHeroSubtitleKm(siteSettings.heroSubtitleKm || '');
    setHeroSubtitleEn(siteSettings.heroSubtitleEn || '');
  }, [siteSettings]);
  const [data, setData] = useState<{
    destinations: Destination[];
    activities: Activity[];
    subLocations: SubLocation[];
    categories: Category[];
    districts: District[];
    services: ServiceItem[];
    itineraries: Itinerary[];
    reviews: Review[];
    visitorPhotos: VisitorPhoto[];
    reports: ContentReport[];
    users: UserProfile[];
  }>({
    destinations: [],
    activities: [],
    subLocations: [],
    categories: [],
    districts: [],
    services: [],
    itineraries: [],
    reviews: [],
    visitorPhotos: [],
    reports: [],
    users: [],
  });

  // Create / Edit form inputs
  const [nameEn, setNameEn] = useState('');
  const [nameKm, setNameKm] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descKm, setDescKm] = useState('');
  const [parentId, setParentId] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [address, setAddress] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [contact, setContact] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [lat, setLat] = useState(String(BATTAMBANG_CENTER.latitude));
  const [lng, setLng] = useState(String(BATTAMBANG_CENTER.longitude));
  const [color, setColor] = useState('#054722');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [distanceMeters, setDistanceMeters] = useState('200');

  const load = async (autoSeedIfEmpty = false) => {
    setLoading(true);
    try {
      let res = await fetchAllAdminCatalog();
      if (autoSeedIfEmpty && res.destinations.length === 0) {
        const added = await seedMissingBattambangData();
        if (added > 0) {
          res = await fetchAllAdminCatalog();
          await refreshCatalog();
        }
      }
      setData(res);
      if (!parentId && res.destinations[0]) setParentId(res.destinations[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    resetForm();
    load(true);
  }, [section]);

  const titles: Record<AdminSection, string> = {
    activities: 'Activities Management',
    'sub-locations': 'Sub-Locations Management',
    categories: 'Categories Management',
    districts: 'Districts Management',
    food: 'Food & Restaurants Management',
    accommodations: 'Accommodation Management',
    itineraries: 'Itineraries Management',
    reviews: 'Reviews & Reports Moderation',
    gallery: 'Photo Gallery & Visitor Photos',
    users: 'Users & Roles Management',
    settings: 'Platform Settings',
  };

  const resetForm = () => {
    setEditingId(null);
    setNameEn('');
    setNameKm('');
    setDescEn('');
    setDescKm('');
    setCoverUrl('');
    setAddress('');
    setPriceRange('');
    setContact('');
    setOpeningHours('');
    setLat(String(BATTAMBANG_CENTER.latitude));
    setLng(String(BATTAMBANG_CENTER.longitude));
    setColor('#054722');
    setDurationMinutes('60');
    setDistanceMeters('200');
  };

  const startEditActivity = (a: Activity) => {
    setEditingId(a.id);
    setNameEn(a.name.en);
    setNameKm(a.name.km);
    setDescEn(a.description.en);
    setDescKm(a.description.km);
    setParentId(a.destinationId);
    setCoverUrl(a.coverImage || '');
    setDurationMinutes(String(a.durationMinutes || 60));
    setLat(String(a.location?.latitude ?? BATTAMBANG_CENTER.latitude));
    setLng(String(a.location?.longitude ?? BATTAMBANG_CENTER.longitude));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditSubLocation = (s: SubLocation) => {
    setEditingId(s.id);
    setNameEn(s.name.en);
    setNameKm(s.name.km);
    setDescEn(s.description.en);
    setDescKm(s.description.km);
    setParentId(s.destinationId);
    setCoverUrl(s.images?.[0] || '');
    setDistanceMeters(String(s.distanceMeters ?? 200));
    setLat(String(s.location.latitude));
    setLng(String(s.location.longitude));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditCategory = (c: Category) => {
    setEditingId(c.id);
    setNameEn(c.name.en);
    setNameKm(c.name.km);
    setColor(c.color || '#054722');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditDistrict = (d: District) => {
    setEditingId(d.id);
    setNameEn(d.name.en);
    setNameKm(d.name.km);
    setDescEn(d.description?.en || '');
    setDescKm(d.description?.km || '');
    setCoverUrl(d.coverImage || '');
    setLat(String(d.center?.latitude ?? BATTAMBANG_CENTER.latitude));
    setLng(String(d.center?.longitude ?? BATTAMBANG_CENTER.longitude));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startEditService = (s: ServiceItem) => {
    setEditingId(s.id);
    setNameEn(s.name.en);
    setNameKm(s.name.km);
    setDescEn(s.description.en);
    setDescKm(s.description.km);
    setCoverUrl(s.coverImage || '');
    setAddress(s.address || '');
    setPriceRange(s.priceRange || '');
    setContact(s.contact || '');
    setOpeningHours(s.openingHours || '');
    setLat(String(s.location.latitude));
    setLng(String(s.location.longitude));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() && !nameKm.trim()) return;
    const baseSlug =
      (nameEn || nameKm)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `item-${Date.now().toString(36)}`;
    const parsedLat = Number(lat) || BATTAMBANG_CENTER.latitude;
    const parsedLng = Number(lng) || BATTAMBANG_CENTER.longitude;

    if (section === 'activities') {
      const existing = editingId ? data.activities.find((x) => x.id === editingId) : undefined;
      const docId = editingId || `act-${baseSlug}`;
      await adminSaveDoc(
        'activities',
        {
          id: docId,
          destinationId: parentId || data.destinations[0]?.id || 'phnom-sampeau',
          slug: existing?.slug || baseSlug,
          name: { en: nameEn.trim(), km: nameKm.trim() || nameEn.trim() },
          description: {
            en: descEn.trim() || nameEn.trim(),
            km: descKm.trim() || descEn.trim() || nameKm.trim(),
          },
          coverImage:
            coverUrl ||
            existing?.coverImage ||
            'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1000&q=80',
          category: existing?.category || 'nature',
          location: { latitude: parsedLat, longitude: parsedLng },
          durationMinutes: Number(durationMinutes) || 60,
          status: existing?.status || 'published',
        },
        docId
      );
    } else if (section === 'sub-locations') {
      const existing = editingId ? data.subLocations.find((x) => x.id === editingId) : undefined;
      const docId = editingId || `sub-${baseSlug}`;
      await adminSaveDoc(
        'subLocations',
        {
          id: docId,
          destinationId: parentId || data.destinations[0]?.id || 'phnom-sampeau',
          name: { en: nameEn.trim(), km: nameKm.trim() || nameEn.trim() },
          description: {
            en: descEn.trim() || nameEn.trim(),
            km: descKm.trim() || descEn.trim() || nameKm.trim(),
          },
          images: coverUrl ? [coverUrl] : existing?.images || [],
          location: { latitude: parsedLat, longitude: parsedLng },
          distanceMeters: Number(distanceMeters) || 200,
          categoryId: existing?.categoryId || 'nature',
          status: existing?.status || 'published',
        },
        docId
      );
    } else if (section === 'categories') {
      const existing = editingId ? data.categories.find((x) => x.id === editingId) : undefined;
      const docId = editingId || baseSlug;
      await adminSaveDoc(
        'categories',
        {
          id: docId,
          slug: existing?.slug || baseSlug,
          name: { en: nameEn.trim(), km: nameKm.trim() || nameEn.trim() },
          icon: existing?.icon || 'Compass',
          color: color || '#054722',
          order: existing?.order || data.categories.length + 1,
        },
        docId
      );
    } else if (section === 'districts') {
      const existing = editingId ? data.districts.find((x) => x.id === editingId) : undefined;
      const docId = editingId || baseSlug;
      await adminSaveDoc(
        'districts',
        {
          id: docId,
          slug: existing?.slug || baseSlug,
          name: { en: nameEn.trim(), km: nameKm.trim() || nameEn.trim() },
          description: {
            en: descEn.trim() || nameEn.trim(),
            km: descKm.trim() || descEn.trim() || nameKm.trim(),
          },
          coverImage:
            coverUrl ||
            existing?.coverImage ||
            'https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=1000&q=80',
          center: { latitude: parsedLat, longitude: parsedLng },
        },
        docId
      );
    } else if (section === 'food' || section === 'accommodations') {
      const existing = editingId ? data.services.find((x) => x.id === editingId) : undefined;
      const svcType = section === 'food' ? 'food' : 'stay';
      const docId = editingId || `${svcType}-${baseSlug}`;
      await adminSaveDoc(
        'services',
        {
          id: docId,
          type: svcType,
          name: { en: nameEn.trim(), km: nameKm.trim() || nameEn.trim() },
          description: {
            en: descEn.trim() || nameEn.trim(),
            km: descKm.trim() || descEn.trim() || nameKm.trim(),
          },
          coverImage:
            coverUrl ||
            existing?.coverImage ||
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80',
          address: address.trim() || 'Battambang City',
          districtId: existing?.districtId || 'battambang-city',
          destinationId: existing?.destinationId || '',
          location: { latitude: parsedLat, longitude: parsedLng },
          openingHours: openingHours.trim() || existing?.openingHours || '7:00 AM – 9:00 PM',
          contact: contact.trim() || existing?.contact || '',
          priceRange: priceRange.trim() || '$5 – $15',
          rating: existing?.rating || 4.5,
          status: existing?.status || 'published',
        },
        docId
      );
    }

    resetForm();
    await load(false);
    await refreshCatalog();
    showToast(editingId ? 'Updated successfully!' : 'Created successfully!');
  };

  const handleDelete = async (collectionName: string, docId: string) => {
    if (!window.confirm('Delete this item?')) return;
    await adminDeleteDoc(collectionName, docId);
    if (editingId === docId) resetForm();
    await load(false);
    await refreshCatalog();
    showToast('Deleted');
  };

  return (
    <AdminLayout title={titles[section]}>
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white ring-1 ring-[#E6E0D0]" />
      ) : (
        <div className="space-y-6">
          {/* Create / Edit Form for CRUD sections */}
          {['activities', 'sub-locations', 'categories', 'districts', 'food', 'accommodations'].includes(
            section
          ) && (
            <form
              onSubmit={handleSaveItem}
              className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wide text-[#054722]">
                  {editingId ? `Editing: ${editingId}` : 'Add New Item'}
                </span>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Name (English)"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <input
                  type="text"
                  placeholder="Name (Khmer)"
                  value={nameKm}
                  onChange={(e) => setNameKm(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                {(section === 'activities' || section === 'sub-locations') && (
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                  >
                    {data.destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name.en}
                      </option>
                    ))}
                  </select>
                )}
                {section === 'categories' && (
                  <label className="flex h-10 items-center gap-2 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]">
                    <span>Color</span>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-6 w-10 cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                )}
                {section === 'activities' && (
                  <input
                    type="number"
                    placeholder="Duration (minutes)"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                )}
                {section === 'sub-locations' && (
                  <input
                    type="number"
                    placeholder="Distance from main pin (m)"
                    value={distanceMeters}
                    onChange={(e) => setDistanceMeters(e.target.value)}
                    className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                )}
                {(section === 'food' || section === 'accommodations') && (
                  <>
                    <input
                      type="text"
                      placeholder="Address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="text"
                      placeholder="Price range (e.g. $5 - $15)"
                      value={priceRange}
                      onChange={(e) => setPriceRange(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="text"
                      placeholder="Opening hours"
                      value={openingHours}
                      onChange={(e) => setOpeningHours(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="text"
                      placeholder="Phone / contact"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                  </>
                )}
                {section !== 'categories' && (
                  <>
                    <input
                      type="text"
                      placeholder="Description (English)"
                      value={descEn}
                      onChange={(e) => setDescEn(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="text"
                      placeholder="Description (Khmer)"
                      value={descKm}
                      onChange={(e) => setDescKm(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="number"
                      step="0.000001"
                      placeholder="Latitude"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <input
                      type="number"
                      step="0.000001"
                      placeholder="Longitude"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <ImageUploader
                      folder={`tosderleng/${
                        section === 'food' || section === 'accommodations'
                          ? 'services'
                          : 'destinations'
                      }`}
                      label={coverUrl ? 'Image Ready ✓' : 'Upload Photo'}
                      compact
                      onUploaded={(urls) => setCoverUrl(urls[0])}
                    />
                  </>
                )}
                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#054722] text-xs font-bold text-white"
                >
                  {editingId ? (
                    <>
                      <Save className="h-4 w-4 text-[#F5C400]" /> Save Changes
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 text-[#F5C400]" /> Create Item
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Activities */}
          {section === 'activities' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.activities.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-[#E6E0D0]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{a.name.en}</div>
                    <div className="truncate text-xs text-[#6C8073]">
                      {a.name.km} • {a.destinationId}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEditActivity(a)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('activities', a.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Sub-Locations */}
          {section === 'sub-locations' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.subLocations.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-[#E6E0D0]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{s.name.en}</div>
                    <div className="truncate text-xs text-[#6C8073]">
                      {s.destinationId} • {s.location.latitude.toFixed(4)},{' '}
                      {s.location.longitude.toFixed(4)}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEditSubLocation(s)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('subLocations', s.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Categories */}
          {section === 'categories' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-[#E6E0D0]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{c.name.en}</div>
                      <div className="truncate text-xs text-[#6C8073]">{c.name.km}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEditCategory(c)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('categories', c.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Districts */}
          {section === 'districts' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.districts.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-[#E6E0D0]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{d.name.en}</div>
                    <div className="truncate text-xs text-[#6C8073]">{d.name.km}</div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEditDistrict(d)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('districts', d.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Food & Accommodations */}
          {(section === 'food' || section === 'accommodations') && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.services
                .filter((s) => s.type === (section === 'food' ? 'food' : 'stay'))
                .map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 ring-1 ring-[#E6E0D0]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getOptimizedImageUrl(s.coverImage, { width: 120 })}
                        alt={s.name.en}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold">{s.name.en}</div>
                        <div className="truncate text-xs text-[#6C8073]">{s.address}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => startEditService(s)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete('services', s.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Itineraries */}
          {section === 'itineraries' && (
            <div className="grid gap-3 md:grid-cols-2">
              {data.itineraries.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-[#E6E0D0]"
                >
                  <div>
                    <div className="text-sm font-bold">{it.title.en}</div>
                    <div className="text-xs text-[#6C8073]">
                      {it.stops.length} stops • {it.estimatedDistanceKm} km •{' '}
                      {it.isPublic ? 'Public' : 'Private'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete('itineraries', it.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Reviews & Reports Moderation */}
          {section === 'reviews' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-sm font-extrabold">Visitor Reviews ({data.reviews.length})</h2>
                {data.reviews.length === 0 ? (
                  <p className="rounded-2xl bg-white p-6 text-xs text-[#6C8073] ring-1 ring-[#E6E0D0]">
                    No reviews submitted yet.
                  </p>
                ) : (
                  data.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-[#E6E0D0]"
                    >
                      <div className="max-w-2xl">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold">{rev.userName}</span>
                          <span className="text-[#6C8073]">on {rev.destinationId}</span>
                          <span className="font-bold text-[#054722]">{rev.rating} ★</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              rev.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-900'
                                : rev.status === 'rejected'
                                ? 'bg-rose-100 text-rose-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {rev.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#43564A]">{rev.comment}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminModerateReview(rev, 'approved');
                            await load(false);
                            await refreshCatalog();
                            showToast('Review approved & rating recalculated');
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminModerateReview(rev, 'rejected');
                            await load(false);
                            await refreshCatalog();
                            showToast('Review rejected');
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-lg bg-amber-500 px-3 text-xs font-bold text-white"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete('reviews', rev.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {data.reports.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-sm font-extrabold">
                    Reported Content ({data.reports.length})
                  </h2>
                  {data.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between rounded-2xl bg-white p-4 text-xs ring-1 ring-[#E6E0D0]"
                    >
                      <div>
                        <span className="font-bold uppercase">{rep.targetType}</span> ({rep.targetId}
                        ): {rep.reason} — <strong>{rep.status}</strong>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateReportStatus(rep.id, 'resolved');
                          await load(false);
                          showToast('Report resolved');
                        }}
                        className="rounded-lg bg-[#054722] px-3 py-1.5 font-bold text-white"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Gallery & Community Visitor Photos */}
          {section === 'gallery' && (
            <div className="space-y-4">
              <h2 className="text-sm font-extrabold">
                Community Submitted Photos ({data.visitorPhotos.length})
              </h2>
              {data.visitorPhotos.length === 0 ? (
                <p className="rounded-2xl bg-white p-6 text-xs text-[#6C8073] ring-1 ring-[#E6E0D0]">
                  No community visitor photos awaiting moderation.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.visitorPhotos.map((vp) => (
                    <div
                      key={vp.id}
                      className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#E6E0D0]"
                    >
                      <img
                        src={getOptimizedImageUrl(vp.url, { width: 480 })}
                        alt={vp.caption}
                        className="h-44 w-full object-cover"
                      />
                      <div className="p-3 text-xs">
                        <div className="font-bold">{vp.caption}</div>
                        <div className="text-[#6C8073]">
                          By {vp.userName} • {vp.destinationId} • <strong>{vp.status}</strong>
                        </div>
                        <div className="mt-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminModerateVisitorPhoto(vp.id, 'approved');
                              await load(false);
                              await refreshCatalog();
                              showToast('Photo approved');
                            }}
                            className="flex-1 rounded-lg bg-emerald-600 py-1.5 font-bold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminModerateVisitorPhoto(vp.id, 'rejected');
                              await load(false);
                              await refreshCatalog();
                              showToast('Photo rejected');
                            }}
                            className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-white"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Users & Role Management */}
          {section === 'users' && (
            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#E6E0D0]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6E0D0] bg-[#FAF9F5] uppercase text-[#6C8073]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE6]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-bold">{u.displayName}</td>
                      <td className="px-4 py-3 text-[#6C8073]">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#E5F3EA] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#054722]">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextRole = u.role === 'admin' ? 'visitor' : 'admin';
                            await adminUpdateUserRole(u.id, nextRole);
                            await load(false);
                            showToast(`Updated ${u.displayName} to ${nextRole}`);
                          }}
                          className="rounded-lg bg-[#FAF9F5] px-3 py-1.5 font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
                        >
                          Switch to {u.role === 'admin' ? 'Visitor' : 'Admin'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Settings */}
          {section === 'settings' && (
            <div className="space-y-6">
              {/* Home Hero Banner Editor */}
              <div className="space-y-4 rounded-2xl bg-white p-5 text-xs ring-1 ring-[#E6E0D0]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#111E16]">
                      Home Hero Banner Image & Headings
                    </h2>
                    <p className="mt-0.5 text-[#6C8073]">
                      Upload a new hero banner photo via Cloudinary or customize the Khmer & English hero text.
                    </p>
                  </div>
                </div>

                {/* Live Hero Preview */}
                <div className="relative h-48 overflow-hidden rounded-2xl bg-[#0E1B13] text-white sm:h-56">
                  {heroImage && (
                    <img
                      src={getOptimizedImageUrl(heroImage, { width: 1600, quality: 'auto:best' })}
                      alt="Hero preview"
                      className="h-full w-full object-cover object-center"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-black/5" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
                  <div className="absolute bottom-4 left-4 right-4">
                    <span className="inline-block rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-bold text-[#F5C400] backdrop-blur-sm">
                      Live Home Hero Preview
                    </span>
                    <div className="mt-1.5 text-lg font-extrabold drop-shadow sm:text-2xl">
                      {heroTitleKm || 'តោះដើរលេង ខេត្តបាត់ដំបង'}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-white/95 drop-shadow">
                      {heroTitleEn || 'Explore Battambang Like a Local'}
                    </div>
                  </div>
                </div>

                {/* Upload & Direct URL */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <ImageUploader
                    folder="tosderleng/site"
                    label="Upload New Hero Image to Cloudinary"
                    onUploaded={(urls) => {
                      if (urls[0]) {
                        setHeroImage(urls[0]);
                        showToast('Hero image uploaded! Click Save Hero Banner to publish.');
                      }
                    }}
                  />
                  <div className="space-y-2.5">
                    <label className="block font-bold text-[#111E16]">
                      Hero Image URL
                      <input
                        type="url"
                        value={heroImage}
                        onChange={(e) => setHeroImage(e.target.value)}
                        placeholder="https://res.cloudinary.com/..."
                        className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                      />
                    </label>
                    <p className="text-[11px] text-[#6C8073]">
                      Recommended: wide landscape photo (1600×900 or larger). Uploaded images are automatically optimized with Cloudinary.
                    </p>
                  </div>
                </div>

                {/* Optional Khmer & English Hero Title / Subtitle */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block font-bold text-[#111E16]">
                    Hero Title (Khmer)
                    <input
                      type="text"
                      maxLength={200}
                      value={heroTitleKm}
                      onChange={(e) => setHeroTitleKm(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                  </label>
                  <label className="block font-bold text-[#111E16]">
                    Hero Title (English)
                    <input
                      type="text"
                      maxLength={200}
                      value={heroTitleEn}
                      onChange={(e) => setHeroTitleEn(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                  </label>
                  <label className="block font-bold text-[#111E16]">
                    Hero Subtitle (Khmer)
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={heroSubtitleKm}
                      onChange={(e) => setHeroSubtitleKm(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#FAF9F5] p-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                  </label>
                  <label className="block font-bold text-[#111E16]">
                    Hero Subtitle (English)
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={heroSubtitleEn}
                      onChange={(e) => setHeroSubtitleEn(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#FAF9F5] p-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={savingHero || !heroImage.trim()}
                    onClick={async () => {
                      setSavingHero(true);
                      try {
                        await saveSiteSettings({
                          id: 'site',
                          heroImage: heroImage.trim(),
                          heroTitleKm: heroTitleKm.trim(),
                          heroTitleEn: heroTitleEn.trim(),
                          heroSubtitleKm: heroSubtitleKm.trim(),
                          heroSubtitleEn: heroSubtitleEn.trim(),
                        });
                        await refreshCatalog();
                        showToast('Home Hero Banner saved and live!');
                      } finally {
                        setSavingHero(false);
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#054722] px-5 font-bold text-white disabled:opacity-50"
                  >
                    <Save className="h-4 w-4 text-[#F5C400]" />
                    {savingHero ? 'Saving...' : 'Save Hero Banner'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeroImage(DEFAULT_SITE_SETTINGS.heroImage);
                      setHeroTitleKm(DEFAULT_SITE_SETTINGS.heroTitleKm || '');
                      setHeroTitleEn(DEFAULT_SITE_SETTINGS.heroTitleEn || '');
                      setHeroSubtitleKm(DEFAULT_SITE_SETTINGS.heroSubtitleKm || '');
                      setHeroSubtitleEn(DEFAULT_SITE_SETTINGS.heroSubtitleEn || '');
                    }}
                    className="min-h-[44px] rounded-xl bg-[#FAF9F5] px-4 font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
                  >
                    Restore Default Hero
                  </button>
                </div>
              </div>

              {/* Platform Configuration & Data Sync */}
              <div className="space-y-4 rounded-2xl bg-white p-5 text-xs ring-1 ring-[#E6E0D0]">
                <h2 className="text-base font-extrabold text-[#111E16]">Platform Configuration</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#FAF9F5] p-3.5">
                    <div className="font-bold">Brand Identity</div>
                    <div className="mt-1 text-[#6C8073]">
                      តោះដើរលេង — TosDerLeng (Battambang Explorer)
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF9F5] p-3.5">
                    <div className="font-bold">Languages</div>
                    <div className="mt-1 text-[#6C8073]">Khmer (primary) & English (secondary)</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const added = await seedMissingBattambangData();
                      await refreshCatalog();
                      showToast(
                        added > 0
                          ? `Imported ${added} missing places & items!`
                          : 'All web places are already stored in Firestore!'
                      );
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#054722] px-5 font-bold text-white"
                  >
                    <Database className="h-4 w-4 text-[#F5C400]" />
                    Import Missing Web Places (Keep My Edits)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          'Reset all default Battambang places back to original defaults? Custom edits on default IDs will be overwritten.'
                        )
                      )
                        return;
                      await seedBattambangDatabase();
                      await refreshCatalog();
                      showToast('Battambang defaults restored!');
                    }}
                    className="min-h-[44px] rounded-xl bg-[#FAF9F5] px-5 font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
                  >
                    Reset Default Seed Data
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  );
};
