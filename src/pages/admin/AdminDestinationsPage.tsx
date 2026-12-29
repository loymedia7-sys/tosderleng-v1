import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import { adminDeleteDoc, adminSaveDoc, fetchAllAdminCatalog } from '../../services/firestoreService';
import { getOptimizedImageUrl } from '../../lib/cloudinary';
import type { Destination } from '../../types';

export const AdminDestinationsPage: React.FC = () => {
  const { refreshCatalog, showToast } = useApp();
  const [items, setItems] = useState<Destination[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const load = async () => {
    const data = await fetchAllAdminCatalog();
    setItems(data.destinations);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter((d) => {
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${d.name.km} ${d.name.en} ${d.slug}`.toLowerCase().includes(q);
  });

  const togglePublish = async (dest: Destination) => {
    const nextStatus = dest.status === 'published' ? 'draft' : 'published';
    await adminSaveDoc('destinations', { ...dest, status: nextStatus, updatedAt: new Date().toISOString() }, dest.id);
    await load();
    await refreshCatalog();
    showToast(`Destination ${nextStatus}`);
  };

  const handleDelete = async (dest: Destination) => {
    if (!window.confirm(`Delete "${dest.name.en}" permanently?`)) return;
    await adminDeleteDoc('destinations', dest.id);
    await load();
    await refreshCatalog();
    showToast('Destination deleted');
  };

  return (
    <AdminLayout title="Manage Destinations">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search destinations..."
                className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm ring-1 ring-[#E6E0D0]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
              className="h-11 rounded-xl bg-white px-3 text-xs font-bold ring-1 ring-[#E6E0D0]"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <Link
            to="/admin/destinations/new"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4 text-[#F5C400]" /> Add Destination
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6E0D0] bg-[#FAF9F5] text-[11px] uppercase text-[#6C8073]">
                <tr>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">District / Category</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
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
                          className="h-11 w-14 rounded-lg object-cover"
                        />
                        <div>
                          <div className="font-bold text-[#111E16]">{d.name.en}</div>
                          <div className="text-[#6C8073]">{d.name.km}</div>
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
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                          d.status === 'published'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {d.status}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/places/${d.slug}`}
                          target="_blank"
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]"
                          title="Preview"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <Link
                          to={`/admin/destinations/${d.id}/edit`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5F3EA] text-[#054722]"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(d)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                          title="Delete"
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
        </div>
      </div>
    </AdminLayout>
  );
};
