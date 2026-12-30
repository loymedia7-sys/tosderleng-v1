import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Edit3, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import {
  adminDeleteDoc,
  adminSaveDoc,
  fetchAllAdminCatalog,
  seedMissingBattambangData,
} from '../../services/firestoreService';
import { getOptimizedImageUrl } from '../../lib/cloudinary';
import type { Destination } from '../../types';

export const AdminDestinationsPage: React.FC = () => {
  const { lang, refreshCatalog, showToast } = useApp();
  const isKm = lang === 'km';
  const [items, setItems] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const load = async (autoSeedIfEmpty = false) => {
    setLoading(true);
    try {
      let data = await fetchAllAdminCatalog();
      if (autoSeedIfEmpty && data.destinations.length === 0) {
        const added = await seedMissingBattambangData();
        if (added > 0) {
          data = await fetchAllAdminCatalog();
          await refreshCatalog();
          showToast(
            isKm
              ? `បានបញ្ចូលទីកន្លែងទាំង ${data.destinations.length} ទៅក្នុង Firestore!`
              : `Imported all ${data.destinations.length} web places into Firestore!`
          );
        }
      }
      setItems(data.destinations);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(true);
  }, []);

  const handleSyncMissing = async () => {
    setSyncing(true);
    try {
      const added = await seedMissingBattambangData();
      await load(false);
      await refreshCatalog();
      showToast(
        added > 0
          ? isKm
            ? `បានធ្វើសមកាលកម្មទិន្នន័យចំនួន ${added} ទៅក្នុង Admin!`
            : `Synced ${added} missing web items into Admin Firestore!`
          : isKm
          ? 'ទីកន្លែងទាំងអស់មាននៅក្នុង Admin រួចហើយ!'
          : 'All web places are already stored in Admin Firestore!'
      );
    } finally {
      setSyncing(false);
    }
  };

  const filtered = items.filter((d) => {
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${d.name.km} ${d.name.en} ${d.slug} ${d.districtId} ${d.categoryId}`
      .toLowerCase()
      .includes(q);
  });

  const togglePublish = async (dest: Destination) => {
    const nextStatus = dest.status === 'published' ? 'draft' : 'published';
    await adminSaveDoc(
      'destinations',
      { ...dest, status: nextStatus, updatedAt: new Date().toISOString() },
      dest.id
    );
    await load(false);
    await refreshCatalog();
    showToast(
      isKm
        ? nextStatus === 'published'
          ? 'បានបោះពុម្ពទីកន្លែង!'
          : 'បានប្តូរទៅជាព្រាង'
        : `Destination ${nextStatus}`
    );
  };

  const handleDelete = async (dest: Destination) => {
    const label = isKm ? dest.name.km || dest.name.en : dest.name.en;
    if (
      !window.confirm(
        isKm ? `តើអ្នកចង់លុប "${label}" ជាអចិន្ត្រៃយ៍មែនទេ?` : `Delete "${dest.name.en}" permanently?`
      )
    )
      return;
    await adminDeleteDoc('destinations', dest.id);
    await load(false);
    await refreshCatalog();
    showToast(isKm ? 'បានលុបទីកន្លែង' : 'Destination deleted');
  };

  return (
    <AdminLayout
      title={
        isKm
          ? `គ្រប់គ្រងតំបន់ទេសចរណ៍ (${items.length})`
          : `Manage Destinations (${items.length})`
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isKm ? 'ស្វែងរកតំបន់ទេសចរណ៍...' : 'Search destinations...'}
                className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm ring-1 ring-[#E6E0D0]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
              className="h-11 rounded-xl bg-white px-3 text-xs font-bold ring-1 ring-[#E6E0D0]"
            >
              <option value="all">{isKm ? 'ស្ថានភាពទាំងអស់' : 'All Status'}</option>
              <option value="published">{isKm ? 'បានបោះពុម្ព' : 'Published'}</option>
              <option value="draft">{isKm ? 'ព្រាង' : 'Draft'}</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncMissing}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#054722] ring-1 ring-[#054722]/25 hover:bg-[#E5F3EA] disabled:opacity-50"
            >
              <Database className="h-4 w-4" />
              {syncing
                ? isKm
                  ? 'កំពុងធ្វើសមកាលកម្ម...'
                  : 'Syncing...'
                : isKm
                ? 'ធ្វើសមកាលកម្មទីកន្លែង'
                : 'Sync Web Places'}
            </button>
            <Link
              to="/admin/destinations/new"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4 text-[#F5C400]" />
              {isKm ? 'បន្ថែមទីកន្លែងថ្មី' : 'Add Destination'}
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]">
          {loading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 animate-pulse rounded-xl bg-[#FAF9F5]" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6E0D0] bg-[#FAF9F5] text-[11px] text-[#6C8073]">
                  <tr>
                    <th className="px-4 py-3">{isKm ? 'តំបន់ទេសចរណ៍' : 'Destination'}</th>
                    <th className="px-4 py-3">{isKm ? 'ស្រុក / ប្រភេទ' : 'District / Category'}</th>
                    <th className="px-4 py-3">{isKm ? 'ពិន្ទុ' : 'Rating'}</th>
                    <th className="px-4 py-3">{isKm ? 'ស្ថានភាព' : 'Status'}</th>
                    <th className="px-4 py-3 text-right">{isKm ? 'សកម្មភាព' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE6]">
                  {filtered.map((d) => (
                    <tr key={d.id} className="hover:bg-[#FAF9F5]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={getOptimizedImageUrl(d.coverImage, { width: 120 })}
                            alt={d.name.en}
                            className="h-11 w-14 shrink-0 rounded-lg object-cover"
                          />
                          <div>
                            <div className="font-bold text-[#111E16]">
                              {isKm ? d.name.km || d.name.en : d.name.en}
                            </div>
                            <div className="text-[#6C8073]">
                              {isKm ? d.name.en : d.name.km}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#43564A]">
                        <div>{d.districtId}</div>
                        <div className="text-[#6C8073]">{d.categoryId}</div>
                      </td>
                      <td className="px-4 py-3 font-bold">
                        {d.rating?.average?.toFixed(1) || '0.0'} ★ ({d.rating?.count || 0})
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => togglePublish(d)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            d.status === 'published'
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {isKm
                            ? d.status === 'published'
                              ? 'បានបោះពុម្ព'
                              : 'ព្រាង'
                            : d.status.toUpperCase()}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/places/${d.slug}`}
                            target="_blank"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]"
                            title={isKm ? 'មើលជាមុន' : 'Preview'}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          <Link
                            to={`/admin/destinations/${d.id}/edit`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                            title={isKm ? 'កែសម្រួល' : 'Edit'}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(d)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                            title={isKm ? 'លុប' : 'Delete'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
