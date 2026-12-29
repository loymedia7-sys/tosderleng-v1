import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import { ImageUploader } from '../../components/ui/ImageUploader';
import { MiniLocationMap } from '../../components/map/MiniLocationMap';
import { adminSaveDoc, fetchAllAdminCatalog } from '../../services/firestoreService';
import { BATTAMBANG_CENTER } from '../../lib/geo';
import type { Activity, Destination, SubLocation } from '../../types';

const TABS = [
  '01 Basic',
  '02 Gallery',
  '03 Location & Map',
  '04 Description',
  '05 Activities',
  '06 Sub-Locations',
  '07 Visitor Info',
  '08 Nearby Services',
  '09 SEO & Publish',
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
  const { categories, districts, services, refreshCatalog, showToast } = useApp();

  const [tab, setTab] = useState(0);
  const [form, setForm] = useState<Destination>(createEmptyDestination());
  const [altNamesText, setAltNamesText] = useState('');
  const [facilitiesText, setFacilitiesText] = useState('parking, toilets');
  const [linkedActivities, setLinkedActivities] = useState<Activity[]>([]);
  const [linkedSubLocations, setLinkedSubLocations] = useState<SubLocation[]>([]);
  const [saving, setSaving] = useState(false);

  // Quick-add sub-location & activity forms inside Tabs 05 & 06
  const [newActEn, setNewActEn] = useState('');
  const [newActKm, setNewActKm] = useState('');
  const [newSubEn, setNewSubEn] = useState('');
  const [newSubKm, setNewSubKm] = useState('');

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
      showToast('Please enter a Khmer or English destination name');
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
      showToast(`Destination saved (${payload.status})!`);
      if (!id) {
        navigate(`/admin/destinations/${savedId}/edit`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddActivity = async () => {
    if (!form.id) {
      showToast('Save the destination first before adding activities');
      return;
    }
    if (!newActEn.trim()) return;
    const slug = `${form.slug}-${newActEn.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const act: Activity = {
      id: slug,
      destinationId: form.id,
      slug,
      name: { en: newActEn.trim(), km: newActKm.trim() || newActEn.trim() },
      description: { en: newActEn.trim(), km: newActKm.trim() || newActEn.trim() },
      coverImage: form.coverImage,
      category: form.categoryId,
      location: form.location,
      durationMinutes: 45,
      status: 'published',
    };
    await adminSaveDoc('activities', act, act.id);
    setLinkedActivities((prev) => [...prev, act]);
    setNewActEn('');
    setNewActKm('');
    await refreshCatalog();
    showToast('Activity added!');
  };

  const handleQuickAddSubLocation = async () => {
    if (!form.id) {
      showToast('Save the destination first before adding sub-locations');
      return;
    }
    if (!newSubEn.trim()) return;
    const subId = `${form.id}-${Date.now().toString(36)}`;
    const sub: SubLocation = {
      id: subId,
      destinationId: form.id,
      name: { en: newSubEn.trim(), km: newSubKm.trim() || newSubEn.trim() },
      description: { en: newSubEn.trim(), km: newSubKm.trim() || newSubEn.trim() },
      images: form.coverImage ? [form.coverImage] : [],
      location: {
        latitude: Number((form.location.latitude + 0.0012).toFixed(6)),
        longitude: Number((form.location.longitude + 0.0012).toFixed(6)),
      },
      distanceMeters: 150,
      categoryId: form.categoryId,
      status: 'published',
    };
    await adminSaveDoc('subLocations', sub, sub.id);
    setLinkedSubLocations((prev) => [...prev, sub]);
    setNewSubEn('');
    setNewSubKm('');
    await refreshCatalog();
    showToast('Sub-location added!');
  };

  return (
    <AdminLayout title={id ? `Edit: ${form.name.en || 'Destination'}` : 'New Destination'}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/admin/destinations"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Destinations
          </Link>
          <div className="flex flex-wrap gap-2">
            {form.slug && (
              <Link
                to={`/places/${form.slug}`}
                target="_blank"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                <ExternalLink className="h-4 w-4" /> Preview
              </Link>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="min-h-[40px] rounded-xl bg-white px-4 text-xs font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('published')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
            >
              <Save className="h-4 w-4 text-[#F5C400]" />
              {saving ? 'Saving...' : 'Publish'}
            </button>
          </div>
        </div>

        {/* 9 Editor Tabs */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setTab(idx)}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition ${
                tab === idx
                  ? 'bg-[#054722] text-white shadow-sm'
                  : 'bg-white text-[#43564A] ring-1 ring-[#E6E0D0]'
              }`}
            >
              {label}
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

          {/* Tab 05: Activities */}
          {tab === 4 && (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Activity name (English)"
                  value={newActEn}
                  onChange={(e) => setNewActEn(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <input
                  type="text"
                  placeholder="Activity name (Khmer)"
                  value={newActKm}
                  onChange={(e) => setNewActKm(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <button
                  type="button"
                  onClick={handleQuickAddActivity}
                  className="h-10 rounded-xl bg-[#054722] text-xs font-bold text-white"
                >
                  + Add Activity
                </button>
              </div>
              <div className="space-y-2">
                {linkedActivities.map((a) => (
                  <div key={a.id} className="rounded-xl bg-[#FAF9F5] p-3 text-xs">
                    <span className="font-bold">{a.name.en}</span> — {a.name.km} ({a.durationMinutes} min)
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 06: Sub-Locations */}
          {tab === 5 && (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Sub-location name (English)"
                  value={newSubEn}
                  onChange={(e) => setNewSubEn(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <input
                  type="text"
                  placeholder="Sub-location name (Khmer)"
                  value={newSubKm}
                  onChange={(e) => setNewSubKm(e.target.value)}
                  className="h-10 rounded-xl bg-[#FAF9F5] px-3 text-xs ring-1 ring-[#E6E0D0]"
                />
                <button
                  type="button"
                  onClick={handleQuickAddSubLocation}
                  className="h-10 rounded-xl bg-[#054722] text-xs font-bold text-white"
                >
                  + Add Sub-Location
                </button>
              </div>
              <div className="space-y-2">
                {linkedSubLocations.map((s) => (
                  <div key={s.id} className="rounded-xl bg-[#FAF9F5] p-3 text-xs">
                    <span className="font-bold">{s.name.en}</span> — {s.name.km} ({s.location.latitude.toFixed(4)}, {s.location.longitude.toFixed(4)})
                  </div>
                ))}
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
