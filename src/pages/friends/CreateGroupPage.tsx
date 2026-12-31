import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { GoogleSignInButton } from '../../components/ui/GoogleSignInButton';
import { VehicleSelector } from '../../components/friends/VehicleSelector';
import { pickLocalized } from '../../lib/i18n';
import { createTravelGroup } from '../../services/liveFriendsService';
import { MAX_GROUP_MEMBERS, type VehicleType } from '../../types/liveFriends';

export const CreateGroupPage: React.FC = () => {
  const { lang, firebaseUser, profile, destinations, showToast } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [vehicle, setVehicle] = useState<VehicleType>('motorcycle');
  const [selectedDestId, setSelectedDestId] = useState('');
  const [inviteHours, setInviteHours] = useState(24);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!name.trim()) {
      showToast(lang === 'km' ? 'សូមបញ្ចូលឈ្មោះក្រុម' : 'Please enter a group name');
      return;
    }

    setSubmitting(true);
    try {
      const destObj = destinations.find((d) => d.id === selectedDestId);
      const group = await createTravelGroup({
        name: name.trim(),
        creator: {
          uid: firebaseUser.uid,
          displayName: profile?.displayName || firebaseUser.displayName || 'Explorer',
          photoURL: profile?.photoURL || firebaseUser.photoURL || '',
        },
        vehicle,
        inviteHours,
        destination: destObj
          ? {
              destinationId: destObj.id,
              nameKm: destObj.name.km,
              nameEn: destObj.name.en,
              latitude: destObj.location.latitude,
              longitude: destObj.location.longitude,
              address: destObj.location.address,
            }
          : null,
      });
      showToast(lang === 'km' ? 'បានបង្កើតក្រុមធ្វើដំណើរ!' : 'Travel group created!');
      navigate(`/friends/${group.id}/invite`, { replace: true });
    } catch (err) {
      console.error(err);
      showToast(
        lang === 'km'
          ? 'មិនអាចបង្កើតក្រុមបានទេ សូមព្យាយាមម្តងទៀត'
          : 'Could not create group. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-xl px-4 py-6 lg:px-6">
        <Link
          to="/friends"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'km' ? 'ត្រឡប់ទៅដើរលេងជាមួយមិត្តភក្តិ' : 'Back to Live Friends'}</span>
        </Link>

        <h1 className="mt-3 text-2xl font-extrabold text-[#111E16]">
          {lang === 'km' ? 'បង្កើតក្រុមធ្វើដំណើរថ្មី' : 'Create Travel Group'}
        </h1>
        <p className="mt-1 text-xs text-[#6C8073]">
          {lang === 'km'
            ? `អតិបរមា ${MAX_GROUP_MEMBERS} នាក់ក្នុងមួយក្រុម រួមទាំងអ្នកបង្កើតក្រុម។`
            : `Up to ${MAX_GROUP_MEMBERS} participants total, including you as group creator.`}
        </p>

        {!firebaseUser ? (
          <div className="mt-6 rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <GoogleSignInButton />
          </div>
        ) : (
          <form
            onSubmit={handleCreate}
            className="mt-5 space-y-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]"
          >
            <div>
              <label className="block text-xs font-extrabold text-[#111E16]">
                {lang === 'km' ? 'ឈ្មោះក្រុមធ្វើដំណើរ *' : 'Travel Group Name *'}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  lang === 'km'
                    ? 'ឧ. ដំណើរកម្សាន្តភ្នំសំពៅ ចុងសប្តាហ៍'
                    : 'e.g. Weekend Phnom Sampeau Ride'
                }
                className="mt-1.5 h-11 w-full rounded-xl bg-[#FAF9F5] px-3.5 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-extrabold text-[#111E16]">
                {lang === 'km' ? 'មធ្យោបាយធ្វើដំណើររបស់អ្នក' : 'Your Transportation'}
              </label>
              <VehicleSelector value={vehicle} onChange={setVehicle} lang={lang} />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#111E16]">
                <MapPin className="h-4 w-4 text-[#054722]" />
                <span>
                  {lang === 'km'
                    ? 'គោលដៅរួម (ជម្រើស — អាចផ្លាស់ប្តូរពេលក្រោយ)'
                    : 'Shared Destination (optional — can change anytime)'}
                </span>
              </label>
              <select
                value={selectedDestId}
                onChange={(e) => setSelectedDestId(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
              >
                <option value="">
                  {lang === 'km' ? '-- មិនទាន់កំណត់គោលដៅ --' : '-- No destination yet --'}
                </option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pickLocalized(d.name, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#111E16]">
                {lang === 'km' ? 'សុពលភាពតំណអញ្ជើញ' : 'Invitation Link Expiration'}
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {[6, 12, 24, 48].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setInviteHours(hrs)}
                    className={`min-h-[38px] rounded-xl text-xs font-bold ring-1 transition ${
                      inviteHours === hrs
                        ? 'bg-[#054722] text-white ring-[#054722]'
                        : 'bg-[#FAF9F5] text-[#43564A] ring-[#E6E0D0]'
                    }`}
                  >
                    {hrs} {lang === 'km' ? 'ម៉ោង' : 'hrs'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#054722] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0A5E2E] disabled:opacity-50"
            >
              <Users className="h-4 w-4 text-[#F5C400]" />
              <span>
                {submitting
                  ? lang === 'km'
                    ? 'កំពុងបង្កើត...'
                    : 'Creating...'
                  : lang === 'km'
                  ? 'បង្កើតក្រុម និងបង្ហាញ QR អញ្ជើញ'
                  : 'Create Group & Show Invite QR'}
              </span>
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
};
