import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { MiniLocationMap } from '../../components/map/MiniLocationMap';
import {
  adminDeleteDoc,
  adminSaveDoc,
  fetchAllAdminCatalog,
} from '../../services/firestoreService';
import { getOptimizedImageUrl } from '../../lib/cloudinary';
import { BATTAMBANG_CENTER } from '../../lib/geo';
import type { Activity, Destination, SubLocation } from '../../types';

const TABS = [
  { km: '01 ព័ត៌មានទូទៅ', en: '01 Basic' },
  { km: '02 រូបភាព', en: '02 Gallery' },
  { km: '03 ទីតាំង និងផែនទី', en: '03 Location & Map' },
  { km: '04 ការពិពណ៌នា', en: '04 Description' },
  { km: '05 សកម្មភាពគួរធ្វើ', en: '05 Activities' },
  { km: '06 ទីកន្លែងតូចៗនៅខាងក្នុង', en: '06 Sub-Locations' },
  { km: '07 ព័ត៌មានភ្ញៀវ', en: '07 Visitor Info' },
  { km: '08 សេវាកម្មក្បែរនោះ', en: '08 Nearby Services' },
  { km: '09 SEO និងបោះពុម្ព', en: '09 SEO & Publish' },
];

function createEmptyDestination(): Destination {
  const now = new Date().toISOString();
  return {
    id: '',
    name: { km: '', en: '' },
    slug: '',
    categoryId: 'nature',
    districtId: 'battambang-city',
    description: { km: '', en: '' },
    highlights: [{ km: '', en: '' }],
    altNames: [],
    coverImage: '',
    gallery: [],
    location: { ...BATTAMBANG_CENTER, address: '' },
    visitorInfo: {
      openingHours: { km: '០៧:០០ ព្រឹក – ០៥:៣០ ល្ងាច', en: '7:00 AM – 5:30 PM Daily' },
      entranceFee: { local: 'ឥតគិតថ្លៃ', foreigner: 'Free' },
      estimatedVisitMinutes: 90,
      facilities: ['parking', 'toilets'],
      tips: { km: '', en: '' },
    },
    rating: { average: 0, count: 0 },
    viewCount: 0,
    isFree: true,
    hiddenGem: false,
    featured: false,
    status: 'draft',
    seo: { titleKm: '', titleEn: '', descriptionKm: '', descriptionEn: '' },
    createdAt: now,
    updatedAt: now,
  };
}

export const AdminDestinationEditorPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, categories, districts, services, refreshCatalog, showToast } = useApp();
  const isKm = lang === 'km';

  const [tab, setTab] = useState(0);
  const [form, setForm] = useState<Destination>(createEmptyDestination());
  const [altNamesText, setAltNamesText] = useState('');
  const [facilitiesText, setFacilitiesText] = useState('parking, toilets');
  const [linkedActivities, setLinkedActivities] = useState<Activity[]>([]);
  const [linkedSubLocations, setLinkedSubLocations] = useState<SubLocation[]>([]);
  const [saving, setSaving] = useState(false);

  // Activity create / edit state inside Tab 05
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [newActEn, setNewActEn] = useState('');
  const [newActKm, setNewActKm] = useState('');
  const [newActDescEn, setNewActDescEn] = useState('');
  const [newActDescKm, setNewActDescKm] = useState('');
  const [newActDuration, setNewActDuration] = useState('45');
  const [newActImage, setNewActImage] = useState('');
  const [savingAct, setSavingAct] = useState(false);

  // Sub-location create / edit state inside Tab 06
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [newSubEn, setNewSubEn] = useState('');
  const [newSubKm, setNewSubKm] = useState('');
  const [newSubDescEn, setNewSubDescEn] = useState('');
  const [newSubDescKm, setNewSubDescKm] = useState('');
  const [newSubDistance, setNewSubDistance] = useState('150');
  const [newSubImages, setNewSubImages] = useState<string[]>([]);
  const [newSubImageUrlInput, setNewSubImageUrlInput] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchAllAdminCatalog().then((data) => {
      const found = data.destinations.find((d) => d.id === id);
      if (found) {
        setForm(found);
        setAltNamesText((found.altNames || []).join(', '));
        setFacilitiesText((found.visitorInfo?.facilities || []).join(', '));
        setLinkedActivities(data.activities.filter((a) => a.destinationId === found.id));
        setLinkedSubLocations(data.subLocations.filter((s) => s.destinationId === found.id));
      }
    });
  }, [id]);

  const handleSave = async (overrideStatus?: 'draft' | 'published') => {
    if (!form.name.en.trim() && !form.name.km.trim()) {
      showToast(
        isKm
          ? 'សូមបញ្ចូលឈ្មោះតំបន់ទេសចរណ៍ជាភាសាខ្មែរ ឬអង់គ្លេស'
          : 'Please enter a Khmer or English destination name'
      );
      return;
    }
    setSaving(true);
    try {
      const computedSlug =
        form.slug.trim() ||
        form.name.en
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') ||
        `place-${Date.now().toString(36)}`;

      const payload: Destination = {
        ...form,
        id: form.id || computedSlug,
        slug: computedSlug,
        altNames: altNamesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        visitorInfo: {
          ...form.visitorInfo,
          facilities: facilitiesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
        status: overrideStatus || form.status,
        updatedAt: new Date().toISOString(),
      };

      const savedId = await adminSaveDoc('destinations', payload, payload.id);
      setForm({ ...payload, id: savedId });
      await refreshCatalog();
      showToast(
        isKm ? 'បានរក្សាទុកតំបន់ទេសចរណ៍ដោយជោគជ័យ!' : `Destination saved (${payload.status})!`
      );
      if (!id) {
        navigate(`/admin/destinations/${savedId}/edit`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const resetActivityForm = () => {
    setEditingActId(null);
    setNewActEn('');
    setNewActKm('');
    setNewActDescEn('');
    setNewActDescKm('');
    setNewActDuration('45');
    setNewActImage('');
  };

  const startEditLinkedActivity = (act: Activity) => {
    setEditingActId(act.id);
    setNewActEn(act.name.en);
    setNewActKm(act.name.km);
    setNewActDescEn(act.description.en);
    setNewActDescKm(act.description.km);
    setNewActDuration(String(act.durationMinutes || 45));
    setNewActImage(act.coverImage || '');
  };

  const handleSaveLinkedActivity = async () => {
    if (!form.id) {
      showToast(
        isKm
          ? 'សូមរក្សាទុកតំបន់ទេសចរណ៍ជាមុនសិន មុននឹងបន្ថែមសកម្មភាព'
          : 'Save the destination first before adding activities'
      );
      return;
    }
    if (!newActEn.trim() && !newActKm.trim()) {
      showToast(
        isKm ? 'សូមបញ្ចូលឈ្មោះសកម្មភាព' : 'Please enter an activity name'
      );
      return;
    }
    setSavingAct(true);
    try {
      const existing = editingActId
        ? linkedActivities.find((a) => a.id === editingActId)
        : undefined;
      const slugPart = newActEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const safeParentSlug =
        form.slug
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || 'place';
      const slug =
        existing?.slug || `${safeParentSlug}-${slugPart || Date.now().toString(36)}`;
      const actId = editingActId || slug;
      const act: Activity = {
        id: actId,
        destinationId: form.id,
        slug,
        name: {
          en: newActEn.trim() || newActKm.trim(),
          km: newActKm.trim() || newActEn.trim(),
        },
        description: {
          en: newActDescEn.trim() || newActEn.trim() || newActKm.trim(),
          km: newActDescKm.trim() || newActKm.trim() || newActDescEn.trim() || newActEn.trim(),
        },
        coverImage: newActImage.trim() || existing?.coverImage || form.coverImage || '',
        category: existing?.category || form.categoryId || 'nature',
        location: existing?.location || form.location,
        durationMinutes: Math.max(0, Number(newActDuration) || 45),
        status: existing?.status || 'published',
      };
      await adminSaveDoc('activities', act, act.id);
      setLinkedActivities((prev) =>
        editingActId ? prev.map((a) => (a.id === act.id ? act : a)) : [...prev, act]
      );
      resetActivityForm();
      await refreshCatalog();
      showToast(
        editingActId
          ? isKm
            ? 'បានកែប្រែសកម្មភាពគួរធ្វើ!'
            : 'Activity updated!'
          : isKm
          ? 'បានបន្ថែមសកម្មភាពគួរធ្វើ!'
          : 'Activity added!'
      );
    } finally {
      setSavingAct(false);
    }
  };

  const handleQuickUpdateActivityImage = async (act: Activity, imageUrl: string) => {
    const updated: Activity = { ...act, coverImage: imageUrl };
    await adminSaveDoc('activities', updated, updated.id);
    setLinkedActivities((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    if (editingActId === updated.id) setNewActImage(imageUrl);
    await refreshCatalog();
    showToast(isKm ? 'បានប្ដូររូបភាពសកម្មភាពគួរធ្វើ!' : 'Activity image updated!');
  };

  const handleDeleteLinkedActivity = async (act: Activity) => {
    if (
      !window.confirm(
        isKm
          ? `តើអ្នកចង់លុប "${act.name.km || act.name.en}" មែនទេ?`
          : `Delete "${act.name.en}"?`
      )
    )
      return;
    await adminDeleteDoc('activities', act.id);
    setLinkedActivities((prev) => prev.filter((a) => a.id !== act.id));
    if (editingActId === act.id) resetActivityForm();
    await refreshCatalog();
    showToast(isKm ? 'បានលុបសកម្មភាព' : 'Activity deleted');
  };

  const resetSubLocationForm = () => {
    setEditingSubId(null);
    setNewSubEn('');
    setNewSubKm('');
    setNewSubDescEn('');
    setNewSubDescKm('');
    setNewSubDistance('150');
    setNewSubImages([]);
    setNewSubImageUrlInput('');
  };

  const startEditLinkedSubLocation = (sub: SubLocation) => {
    setEditingSubId(sub.id);
    setNewSubEn(sub.name.en);
    setNewSubKm(sub.name.km);
    setNewSubDescEn(sub.description.en);
    setNewSubDescKm(sub.description.km);
    setNewSubDistance(String(sub.distanceMeters ?? 150));
    setNewSubImages(sub.images || []);
    setNewSubImageUrlInput('');
  };

  const handleSaveLinkedSubLocation = async () => {
    if (!form.id) {
      showToast(
        isKm
          ? 'សូមរក្សាទុកតំបន់ទេសចរណ៍ជាមុនសិន មុននឹងបន្ថែមទីកន្លែងតូចៗ'
          : 'Save the destination first before adding sub-locations'
      );
      return;
    }
    if (!newSubEn.trim() && !newSubKm.trim()) {
      showToast(
        isKm ? 'សូមបញ្ចូលឈ្មោះទីកន្លែងតូចៗ' : 'Please enter a sub-location name'
      );
      return;
    }
    setSavingSub(true);
    try {
      const existing = editingSubId
        ? linkedSubLocations.find((s) => s.id === editingSubId)
        : undefined;
      const subId = editingSubId || `${form.id}-${Date.now().toString(36)}`;
      const cleanedImages = newSubImages.filter(Boolean).slice(0, 20);
      const sub: SubLocation = {
        id: subId,
        destinationId: form.id,
        name: {
          en: newSubEn.trim() || newSubKm.trim(),
          km: newSubKm.trim() || newSubEn.trim(),
        },
        description: {
          en: newSubDescEn.trim() || newSubEn.trim() || newSubKm.trim(),
          km: newSubDescKm.trim() || newSubKm.trim() || newSubDescEn.trim() || newSubEn.trim(),
        },
        images:
          cleanedImages.length > 0
            ? cleanedImages
            : existing?.images?.length
            ? existing.images
            : form.coverImage
            ? [form.coverImage]
            : [],
        location: existing?.location || {
          latitude: Number((form.location.latitude + 0.0012).toFixed(6)),
          longitude: Number((form.location.longitude + 0.0012).toFixed(6)),
        },
        distanceMeters: Math.max(0, Number(newSubDistance) || 150),
        categoryId: existing?.categoryId || form.categoryId || 'nature',
        status: existing?.status || 'published',
      };
      await adminSaveDoc('subLocations', sub, sub.id);
      setLinkedSubLocations((prev) =>
        editingSubId ? prev.map((s) => (s.id === sub.id ? sub : s)) : [...prev, sub]
      );
      resetSubLocationForm();
      await refreshCatalog();
      showToast(
        editingSubId
          ? isKm
            ? 'បានកែប្រែទីកន្លែងតូចៗ!'
            : 'Sub-location updated!'
          : isKm
          ? 'បានបន្ថែមទីកន្លែងតូចៗ!'
          : 'Sub-location added!'
      );
    } finally {
      setSavingSub(false);
    }
  };

  const handleQuickUpdateSubLocationImages = async (sub: SubLocation, uploadedUrls: string[]) => {
    if (uploadedUrls.length === 0) return;
    // Put newly uploaded photo(s) first so the card cover immediately updates
    const nextImages = [...uploadedUrls, ...(sub.images || []).filter((u) => !uploadedUrls.includes(u))].slice(0, 20);
    const updated: SubLocation = { ...sub, images: nextImages };
    await adminSaveDoc('subLocations', updated, updated.id);
    setLinkedSubLocations((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (editingSubId === updated.id) setNewSubImages(nextImages);
    await refreshCatalog();
    showToast(isKm ? 'បានបង្ហោះរូបភាពទីកន្លែងតូចៗ!' : 'Sub-location photo updated!');
  };

  const handleDeleteLinkedSubLocation = async (sub: SubLocation) => {
    if (
      !window.confirm(
        isKm
          ? `តើអ្នកចង់លុប "${sub.name.km || sub.name.en}" មែនទេ?`
          : `Delete "${sub.name.en}"?`
      )
    )
      return;
    await adminDeleteDoc('subLocations', sub.id);
    setLinkedSubLocations((prev) => prev.filter((s) => s.id !== sub.id));
    if (editingSubId === sub.id) resetSubLocationForm();
    await refreshCatalog();
    showToast(isKm ? 'បានលុបទីកន្លែងតូចៗ' : 'Sub-location deleted');
  };

  return (
    <AdminLayout
      title={
        id
          ? `${isKm ? 'កែសម្រួល' : 'Edit'}: ${
              isKm ? form.name.km || form.name.en || 'តំបន់ទេសចរណ៍' : form.name.en || 'Destination'
            }`
          : isKm
          ? 'បន្ថែមតំបន់ទេសចរណ៍ថ្មី'
          : 'New Destination'
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/admin/destinations"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722]"
          >
            <ArrowLeft className="h-4 w-4" />
            {isKm ? 'ត្រឡប់ទៅបញ្ជីតំបន់ទេសចរណ៍' : 'Back to Destinations'}
          </Link>
          <div className="flex flex-wrap gap-2">
            {form.slug && (
              <Link
                to={`/places/${form.slug}`}
                target="_blank"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                <ExternalLink className="h-4 w-4" /> {isKm ? 'មើលជាមុន' : 'Preview'}
              </Link>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="min-h-[40px] rounded-xl bg-white px-4 text-xs font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
            >
              {isKm ? 'រក្សាទុកជាព្រាង' : 'Save Draft'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('published')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
            >
              <Save className="h-4 w-4 text-[#F5C400]" />
              {saving ? (isKm ? 'កំពុងរក្សាទុក...' : 'Saving...') : isKm ? 'បោះពុម្ព' : 'Publish'}
            </button>
          </div>
        </div>

        {/* 9 Editor Tabs */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tItem, idx) => (
            <button
              key={tItem.en}
              type="button"
              onClick={() => setTab(idx)}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition ${
                tab === idx
                  ? 'bg-[#054722] text-white shadow-sm'
                  : 'bg-white text-[#43564A] ring-1 ring-[#E6E0D0]'
              }`}
            >
              {tItem[lang]}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          {/* Tab 01: Basic Info */}
          {tab === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold">
                Name (Khmer)
                <input
                  type="text"
                  value={form.name.km}
                  onChange={(e) => setForm({ ...form, name: { ...form.name, km: e.target.value } })}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="block text-xs font-bold">
                Name (English)
                <input
                  type="text"
                  value={form.name.en}
                  onChange={(e) => setForm({ ...form, name: { ...form.name, en: e.target.value } })}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="block text-xs font-bold">
                URL Slug
                <input
                  type="text"
                  value={form.slug}
                  placeholder="phnom-sampeau"
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="block text-xs font-bold">
                Alternative Search Spellings (comma-separated)
                <input
                  type="text"
                  value={altNamesText}
                  placeholder="Phnom Sampov, Bat Cave"
                  onChange={(e) => setAltNamesText(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="block text-xs font-bold">
                Category
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name.en} ({c.name.km})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold">
                District
                <select
                  value={form.districtId}
                  onChange={(e) => setForm({ ...form, districtId: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name.en} ({d.name.km})
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-5 pt-2 text-xs font-bold sm:col-span-2">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  />
                  Featured Destination
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.hiddenGem}
                    onChange={(e) => setForm({ ...form, hiddenGem: e.target.checked })}
                  />
                  Hidden Gem
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isFree}
                    onChange={(e) => setForm({ ...form, isFree: e.target.checked })}
                  />
                  Free Entry
                </label>
              </div>
            </div>
          )}

          {/* Tab 02: Cover & Gallery */}
          {tab === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold">Cover Image</h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <input
                    type="url"
                    value={form.coverImage}
                    onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                    placeholder="https://res.cloudinary.com/..."
                    className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                  />
                  <ImageUploader
                    folder="tosderleng/destinations"
                    label="Upload Cover to Cloudinary"
                    compact
                    onUploaded={(urls) => setForm({ ...form, coverImage: urls[0] })}
                  />
                </div>
                {form.coverImage && (
                  <img
                    src={form.coverImage}
                    alt="Cover preview"
                    className="mt-3 h-44 w-72 rounded-2xl object-cover ring-1 ring-[#E6E0D0]"
                  />
                )}
              </div>

              <div className="border-t border-[#F2EFE6] pt-4">
                <h3 className="mb-2 text-sm font-bold">Gallery Photos ({form.gallery.length})</h3>
                <ImageUploader
                  folder="tosderleng/destinations"
                  label="Upload Multiple Gallery Images to Cloudinary"
                  multiple
                  onUploaded={(urls) =>
                    setForm({
                      ...form,
                      gallery: [
                        ...form.gallery,
                        ...urls.map((u, idx) => ({
                          url: u,
                          caption: form.name.en,
                          attribution: 'TosDerLeng',
                          order: form.gallery.length + idx + 1,
                        })),
                      ],
                    })
                  }
                />
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {form.gallery.map((g, i) => (
                    <div key={i} className="overflow-hidden rounded-xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0]">
                      <img src={g.url} alt="" className="h-28 w-full object-cover" />
                      <div className="flex items-center gap-1 p-2">
                        <input
                          type="text"
                          value={g.caption || ''}
                          onChange={(e) => {
                            const next = [...form.gallery];
                            next[i] = { ...next[i], caption: e.target.value };
                            setForm({ ...form, gallery: next });
                          }}
                          placeholder="Caption"
                          className="h-8 flex-1 rounded bg-white px-2 text-xs ring-1 ring-[#E6E0D0]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              gallery: form.gallery.filter((_, idx) => idx !== i),
                            })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 03: Location & Interactive Map Picker */}
          {tab === 2 && (
            <div className="space-y-4">
              <p className="text-xs text-[#6C8073]">
                Click anywhere on the Battambang map below to drop the exact destination pin.
              </p>
              <MiniLocationMap
                center={form.location}
                zoom={12}
                interactivePicker
                onPickLocation={(coords) =>
                  setForm({ ...form, location: { ...form.location, ...coords } })
                }
                heightClass="h-80"
                markers={[
                  {
                    id: 'picked',
                    label: form.name.en || 'Selected Pin',
                    latitude: form.location.latitude,
                    longitude: form.location.longitude,
                    kind: 'main',
                  },
                ]}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-bold">
                  Latitude
                  <input
                    type="number"
                    step="0.000001"
                    value={form.location.latitude}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        location: { ...form.location, latitude: Number(e.target.value) },
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                  />
                </label>
                <label className="text-xs font-bold">
                  Longitude
                  <input
                    type="number"
                    step="0.000001"
                    value={form.location.longitude}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        location: { ...form.location, longitude: Number(e.target.value) },
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                  />
                </label>
                <label className="text-xs font-bold">
                  Address
                  <input
                    type="text"
                    value={form.location.address || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        location: { ...form.location, address: e.target.value },
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Tab 04: Description & Highlights */}
          {tab === 3 && (
            <div className="space-y-4">
              <label className="block text-xs font-bold">
                Description (Khmer)
                <textarea
                  rows={4}
                  value={form.description.km}
                  onChange={(e) =>
                    setForm({ ...form, description: { ...form.description, km: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl bg-[#FAF9F5] p-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="block text-xs font-bold">
                Description (English)
                <textarea
                  rows={4}
                  value={form.description.en}
                  onChange={(e) =>
                    setForm({ ...form, description: { ...form.description, en: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl bg-[#FAF9F5] p-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold">Highlights</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, highlights: [...form.highlights, { km: '', en: '' }] })
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#054722]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Highlight
                  </button>
                </div>
                <div className="space-y-2">
                  {form.highlights.map((hl, i) => (
                    <div key={i} className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Khmer highlight"
                        value={hl.km}
                        onChange={(e) => {
                          const next = [...form.highlights];
                          next[i] = { ...next[i], km: e.target.value };
                          setForm({ ...form, highlights: next });
                        }}
                        className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                      />
                      <input
                        type="text"
                        placeholder="English highlight"
                        value={hl.en}
                        onChange={(e) => {
                          const next = [...form.highlights];
                          next[i] = { ...next[i], en: e.target.value };
                          setForm({ ...form, highlights: next });
                        }}
                        className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 05: Activities (សកម្មភាពគួរធ្វើ) */}
          {tab === 4 && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#054722]">
                    {editingActId
                      ? isKm
                        ? 'កំពុងកែសម្រួលសកម្មភាពគួរធ្វើ'
                        : 'Editing Activity'
                      : isKm
                      ? 'បន្ថែមសកម្មភាពគួរធ្វើថ្មី'
                      : 'Add New Activity'}
                  </span>
                  {editingActId && (
                    <button
                      type="button"
                      onClick={resetActivityForm}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                    >
                      <X className="h-3.5 w-3.5" />
                      {isKm ? 'បោះបង់ការកែប្រែ' : 'Cancel Edit'}
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder={isKm ? 'ឈ្មោះសកម្មភាព (ខ្មែរ)' : 'Activity name (Khmer)'}
                    value={newActKm}
                    onChange={(e) => setNewActKm(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="text"
                    placeholder={isKm ? 'ឈ្មោះសកម្មភាព (អង់គ្លេស)' : 'Activity name (English)'}
                    value={newActEn}
                    onChange={(e) => setNewActEn(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder={isKm ? 'រយៈពេល (នាទី)' : 'Duration (minutes)'}
                    value={newActDuration}
                    onChange={(e) => setNewActDuration(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="text"
                    placeholder={isKm ? 'ការពិពណ៌នា (ខ្មែរ)' : 'Description (Khmer)'}
                    value={newActDescKm}
                    onChange={(e) => setNewActDescKm(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0] sm:col-span-1"
                  />
                  <input
                    type="text"
                    placeholder={isKm ? 'ការពិពណ៌នា (អង់គ្លេស)' : 'Description (English)'}
                    value={newActDescEn}
                    onChange={(e) => setNewActDescEn(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0] sm:col-span-2"
                  />
                </div>

                {/* Activity Image Upload & Preview */}
                <div className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-[#E6E0D0]">
                  <div className="text-xs font-bold text-[#111E16]">
                    {isKm ? 'រូបភាពសកម្មភាពគួរធ្វើ' : 'Activity Cover Image'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ImageUploader
                      folder="tosderleng/activities"
                      label={
                        newActImage
                          ? isKm
                            ? 'ប្ដូររូបភាព'
                            : 'Change Image'
                          : isKm
                          ? 'បង្ហោះរូបភាព (Upload)'
                          : 'Upload Image'
                      }
                      compact
                      onUploaded={(urls) => {
                        if (urls[0]) {
                          setNewActImage(urls[0]);
                          showToast(isKm ? 'បានបង្ហោះរូបភាពរួចរាល់!' : 'Image uploaded!');
                        }
                      }}
                    />
                    <input
                      type="url"
                      placeholder="https://res.cloudinary.com/..."
                      value={newActImage}
                      onChange={(e) => setNewActImage(e.target.value)}
                      className="h-10 min-w-[200px] flex-1 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    {newActImage && (
                      <button
                        type="button"
                        onClick={() => setNewActImage('')}
                        className="inline-flex h-10 items-center gap-1 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {isKm ? 'ដករូបចេញ' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {newActImage && (
                    <img
                      src={getOptimizedImageUrl(newActImage, { width: 480 })}
                      alt="Activity preview"
                      className="mt-2 h-32 w-52 rounded-xl object-cover ring-1 ring-[#E6E0D0]"
                    />
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingAct}
                    onClick={handleSaveLinkedActivity}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {editingActId ? (
                      <>
                        <Save className="h-4 w-4 text-[#F5C400]" />
                        {savingAct
                          ? isKm
                            ? 'កំពុងរក្សាទុក...'
                            : 'Saving...'
                          : isKm
                          ? 'រក្សាទុកការកែប្រែ'
                          : 'Save Activity Changes'}
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 text-[#F5C400]" />
                        {savingAct
                          ? isKm
                            ? 'កំពុងបន្ថែម...'
                            : 'Adding...'
                          : isKm
                          ? 'បន្ថែមសកម្មភាពគួរធ្វើ'
                          : 'Add Activity'}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Linked Activities List */}
              <div className="space-y-2.5">
                {linkedActivities.length === 0 ? (
                  <p className="rounded-xl bg-[#FAF9F5] p-4 text-xs text-[#6C8073]">
                    {isKm
                      ? 'មិនទាន់មានសកម្មភាពគួរធ្វើសម្រាប់ទីកន្លែងនេះនៅឡើយទេ។'
                      : 'No activities linked to this destination yet.'}
                  </p>
                ) : (
                  linkedActivities.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#E5F3EA] ring-1 ring-[#E6E0D0]">
                          {a.coverImage ? (
                            <img
                              src={getOptimizedImageUrl(a.coverImage, { width: 240 })}
                              alt={a.name.km || a.name.en}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#054722]/40">
                              <ImageIcon className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[#111E16]">
                            {isKm ? a.name.km || a.name.en : a.name.en}
                          </div>
                          <div className="truncate text-[11px] text-[#6C8073]">
                            {isKm ? a.name.en : a.name.km} • {a.durationMinutes}{' '}
                            {isKm ? 'នាទី' : 'min'}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ImageUploader
                          folder="tosderleng/activities"
                          label={isKm ? 'ប្ដូររូបភាព' : 'Upload Photo'}
                          compact
                          onUploaded={(urls) => {
                            if (urls[0]) handleQuickUpdateActivityImage(a, urls[0]);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => startEditLinkedActivity(a)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3EA] text-[#054722]"
                          title={isKm ? 'កែសម្រួល' : 'Edit'}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLinkedActivity(a)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                          title={isKm ? 'លុប' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 06: Sub-Locations (ទីកន្លែងតូចៗនៅខាងក្នុង) */}
          {tab === 5 && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#054722]">
                    {editingSubId
                      ? isKm
                        ? 'កំពុងកែសម្រួលទីកន្លែងតូចៗនៅខាងក្នុង'
                        : 'Editing Sub-Location'
                      : isKm
                      ? 'បន្ថែមទីកន្លែងតូចៗនៅខាងក្នុងថ្មី'
                      : 'Add New Sub-Location'}
                  </span>
                  {editingSubId && (
                    <button
                      type="button"
                      onClick={resetSubLocationForm}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                    >
                      <X className="h-3.5 w-3.5" />
                      {isKm ? 'បោះបង់ការកែប្រែ' : 'Cancel Edit'}
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder={isKm ? 'ឈ្មោះទីកន្លែងតូចៗ (ខ្មែរ)' : 'Sub-location name (Khmer)'}
                    value={newSubKm}
                    onChange={(e) => setNewSubKm(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="text"
                    placeholder={
                      isKm ? 'ឈ្មោះទីកន្លែងតូចៗ (អង់គ្លេស)' : 'Sub-location name (English)'
                    }
                    value={newSubEn}
                    onChange={(e) => setNewSubEn(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder={isKm ? 'ចម្ងាយពីចំណុចកណ្តាល (ម៉ែត្រ)' : 'Distance (meters)'}
                    value={newSubDistance}
                    onChange={(e) => setNewSubDistance(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="text"
                    placeholder={isKm ? 'ការពិពណ៌នា (ខ្មែរ)' : 'Description (Khmer)'}
                    value={newSubDescKm}
                    onChange={(e) => setNewSubDescKm(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0]"
                  />
                  <input
                    type="text"
                    placeholder={isKm ? 'ការពិពណ៌នា (អង់គ្លេស)' : 'Description (English)'}
                    value={newSubDescEn}
                    onChange={(e) => setNewSubDescEn(e.target.value)}
                    className="h-10 rounded-xl bg-white px-3 text-xs ring-1 ring-[#E6E0D0] sm:col-span-2"
                  />
                </div>

                {/* Sub-Location Multi-Image Upload & Preview */}
                <div className="space-y-2.5 rounded-xl bg-white p-3 ring-1 ring-[#E6E0D0]">
                  <div className="text-xs font-bold text-[#111E16]">
                    {isKm
                      ? `រូបភាពទីកន្លែងតូចៗនៅខាងក្នុង (${newSubImages.length})`
                      : `Sub-Location Photos (${newSubImages.length})`}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ImageUploader
                      folder="tosderleng/sublocations"
                      label={isKm ? 'បង្ហោះរូបភាព (Upload)' : 'Upload Photos'}
                      multiple
                      compact
                      onUploaded={(urls) => {
                        setNewSubImages((prev) => [...prev, ...urls].slice(0, 20));
                        showToast(isKm ? 'បានបង្ហោះរូបភាពរួចរាល់!' : 'Photos uploaded!');
                      }}
                    />
                    <input
                      type="url"
                      placeholder={
                        isKm ? 'ឬបិទភ្ជាប់តំណរូបភាព (URL)...' : 'Or paste image URL...'
                      }
                      value={newSubImageUrlInput}
                      onChange={(e) => setNewSubImageUrlInput(e.target.value)}
                      className="h-10 min-w-[180px] flex-1 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = newSubImageUrlInput.trim();
                        if (!url) return;
                        setNewSubImages((prev) => [...prev, url].slice(0, 20));
                        setNewSubImageUrlInput('');
                      }}
                      className="h-10 rounded-xl bg-[#E5F3EA] px-3 text-xs font-bold text-[#054722]"
                    >
                      {isKm ? '+ បន្ថែម URL' : '+ Add URL'}
                    </button>
                  </div>

                  {newSubImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
                      {newSubImages.map((imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className="relative overflow-hidden rounded-xl bg-[#FAF9F5] ring-1 ring-[#E6E0D0]"
                        >
                          <img
                            src={getOptimizedImageUrl(imgUrl, { width: 320 })}
                            alt={`Sub-location ${idx + 1}`}
                            className="h-24 w-full object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#054722] px-2 py-0.5 text-[10px] font-bold text-[#F5C400]">
                              {isKm ? 'រូបគម្រប' : 'Cover'}
                            </span>
                          )}
                          <div className="flex items-center justify-between gap-1 p-1.5">
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setNewSubImages((prev) => [
                                    imgUrl,
                                    ...prev.filter((_, i) => i !== idx),
                                  ])
                                }
                                className="rounded-lg bg-[#E5F3EA] px-2 py-1 text-[10px] font-bold text-[#054722]"
                              >
                                {isKm ? 'ដាក់ជាគម្រប' : 'Set Cover'}
                              </button>
                            ) : (
                              <span className="text-[10px] font-semibold text-[#6C8073]">#1</span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setNewSubImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                              title={isKm ? 'លុបរូប' : 'Remove'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingSub}
                    onClick={handleSaveLinkedSubLocation}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {editingSubId ? (
                      <>
                        <Save className="h-4 w-4 text-[#F5C400]" />
                        {savingSub
                          ? isKm
                            ? 'កំពុងរក្សាទុក...'
                            : 'Saving...'
                          : isKm
                          ? 'រក្សាទុកការកែប្រែ'
                          : 'Save Sub-Location'}
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 text-[#F5C400]" />
                        {savingSub
                          ? isKm
                            ? 'កំពុងបន្ថែម...'
                            : 'Adding...'
                          : isKm
                          ? 'បន្ថែមទីកន្លែងតូចៗ'
                          : 'Add Sub-Location'}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Linked Sub-Locations List */}
              <div className="space-y-2.5">
                {linkedSubLocations.length === 0 ? (
                  <p className="rounded-xl bg-[#FAF9F5] p-4 text-xs text-[#6C8073]">
                    {isKm
                      ? 'មិនទាន់មានទីកន្លែងតូចៗនៅខាងក្នុងសម្រាប់ទីកន្លែងនេះនៅឡើយទេ។'
                      : 'No sub-locations linked to this destination yet.'}
                  </p>
                ) : (
                  linkedSubLocations.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9F5] p-3 ring-1 ring-[#E6E0D0]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#E5F3EA] ring-1 ring-[#E6E0D0]">
                          {s.images?.[0] ? (
                            <img
                              src={getOptimizedImageUrl(s.images[0], { width: 240 })}
                              alt={s.name.km || s.name.en}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#054722]/40">
                              <ImageIcon className="h-5 w-5" />
                            </div>
                          )}
                          {(s.images?.length || 0) > 1 && (
                            <span className="absolute bottom-1 right-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              +{s.images.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[#111E16]">
                            {isKm ? s.name.km || s.name.en : s.name.en}
                          </div>
                          <div className="truncate text-[11px] text-[#6C8073]">
                            {isKm ? s.name.en : s.name.km} • {s.distanceMeters ?? 0} m
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ImageUploader
                          folder="tosderleng/sublocations"
                          label={isKm ? 'ប្ដូររូបភាព' : 'Upload Photo'}
                          multiple
                          compact
                          onUploaded={(urls) => handleQuickUpdateSubLocationImages(s, urls)}
                        />
                        <button
                          type="button"
                          onClick={() => startEditLinkedSubLocation(s)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3EA] text-[#054722]"
                          title={isKm ? 'កែសម្រួល' : 'Edit'}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLinkedSubLocation(s)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                          title={isKm ? 'លុប' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 07: Visitor Info */}
          {tab === 6 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold">
                Opening Hours (Khmer)
                <input
                  type="text"
                  value={form.visitorInfo.openingHours.km}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorInfo: {
                        ...form.visitorInfo,
                        openingHours: { ...form.visitorInfo.openingHours, km: e.target.value },
                      },
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold">
                Opening Hours (English)
                <input
                  type="text"
                  value={form.visitorInfo.openingHours.en}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorInfo: {
                        ...form.visitorInfo,
                        openingHours: { ...form.visitorInfo.openingHours, en: e.target.value },
                      },
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold">
                Entrance Fee (Local)
                <input
                  type="text"
                  value={form.visitorInfo.entranceFee.local}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorInfo: {
                        ...form.visitorInfo,
                        entranceFee: { ...form.visitorInfo.entranceFee, local: e.target.value },
                      },
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold">
                Entrance Fee (Foreigner)
                <input
                  type="text"
                  value={form.visitorInfo.entranceFee.foreigner}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorInfo: {
                        ...form.visitorInfo,
                        entranceFee: { ...form.visitorInfo.entranceFee, foreigner: e.target.value },
                      },
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold">
                Estimated Visit Minutes
                <input
                  type="number"
                  value={form.visitorInfo.estimatedVisitMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorInfo: {
                        ...form.visitorInfo,
                        estimatedVisitMinutes: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold">
                Facilities (comma-separated)
                <input
                  type="text"
                  value={facilitiesText}
                  onChange={(e) => setFacilitiesText(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
            </div>
          )}

          {/* Tab 08: Nearby Services */}
          {tab === 7 && (
            <div className="space-y-3 text-xs">
              <p className="text-[#6C8073]">
                Services linked to this destination or located nearby in the same district:
              </p>
              {services
                .filter((s) => s.destinationId === form.id || s.districtId === form.districtId)
                .map((s) => (
                  <div key={s.id} className="rounded-xl bg-[#FAF9F5] p-3">
                    <span className="font-bold">{s.name.en}</span> ({s.type}) — {s.address}
                  </div>
                ))}
              <div className="flex gap-2 pt-2">
                <Link to="/admin/food" className="font-bold text-[#054722] underline">
                  Manage Food & Restaurants
                </Link>
                <Link to="/admin/accommodations" className="font-bold text-[#054722] underline">
                  Manage Stays
                </Link>
              </div>
            </div>
          )}

          {/* Tab 09: SEO & Publishing */}
          {tab === 8 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-bold">
                Publishing Status
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as 'draft' | 'published' })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                >
                  <option value="draft">Draft (hidden from public)</option>
                  <option value="published">Published (live on public map & directory)</option>
                </select>
              </label>
              <label className="text-xs font-bold">
                SEO Title (English)
                <input
                  type="text"
                  value={form.seo?.titleEn || ''}
                  onChange={(e) =>
                    setForm({ ...form, seo: { ...form.seo, titleEn: e.target.value } })
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
              <label className="text-xs font-bold sm:col-span-2">
                SEO Meta Description (English)
                <textarea
                  rows={2}
                  value={form.seo?.descriptionEn || ''}
                  onChange={(e) =>
                    setForm({ ...form, seo: { ...form.seo, descriptionEn: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl bg-[#FAF9F5] p-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
