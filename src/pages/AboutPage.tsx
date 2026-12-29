import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Download, Map as MapIcon, Shield, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const AboutPage: React.FC = () => {
  const { lang, destinations, districts, activities } = useApp();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 lg:px-6">
        <div className="rounded-3xl bg-[#054722] p-6 text-white sm:p-8">
          <div className="flex items-center gap-3.5">
            <img src="/app-icon-192.png" alt="TosDerLeng" className="h-16 w-16 rounded-2xl shadow-lg" />
            <div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">តោះដើរលេង — TosDerLeng</h1>
              <p className="text-xs font-semibold text-[#F5C400]">
                {lang === 'km'
                  ? 'កម្មវិធីស្វែងយល់ពីទេសចរណ៍ខេត្តបាត់ដំបង'
                  : 'Mobile-First Battambang Tourism Discovery Platform'}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#E5F3EA]/90">
            {lang === 'km'
              ? 'តោះដើរលេង (TosDerLeng) ត្រូវបានបង្កើតឡើងដើម្បីជួយភ្ញៀវទេសចរជាតិ និងអន្តរជាតិស្វែងរកតំបន់ទេសចរណ៍ពិតប្រាកដនៅទូទាំងខេត្តបាត់ដំបង ទស្សនារូបភាពពិត ស្វែងយល់ពីសកម្មភាព ទីតាំងតូចៗនៅខាងក្នុងតំបន់ ម្ហូបឆ្ងាញ់ កន្លែងស្នាក់នៅ និងផែនទីបង្ហាញផ្លូវយ៉ាងងាយស្រួល។'
              : 'TosDerLeng helps Cambodian and international travelers explore Battambang Province with real photos, verified coordinates, interactive maps, sub-locations inside major parks, local food & stays, authentic visitor reviews, and custom route planning.'}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/map"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F5C400] px-5 text-xs font-extrabold text-[#022B13]"
            >
              <MapIcon className="h-4 w-4" />
              {lang === 'km' ? 'បើកផែនទីបាត់ដំបង' : 'Explore Interactive Map'}
            </Link>
            {installEvent && (
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/15 px-5 text-xs font-bold text-white"
              >
                <Download className="h-4 w-4 text-[#F5C400]" />
                {lang === 'km' ? 'ដំឡើងកម្មវិធីលើទូរស័ព្ទ' : 'Install App on Home Screen'}
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 ring-1 ring-[#E6E0D0]">
            <Compass className="h-7 w-7 text-[#054722]" />
            <div className="mt-3 text-2xl font-extrabold text-[#111E16]">{destinations.length}+</div>
            <div className="text-xs text-[#6C8073]">
              {lang === 'km' ? 'តំបន់ទេសចរណ៍នៅបាត់ដំបង' : 'Curated Destinations'}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-[#E6E0D0]">
            <Star className="h-7 w-7 text-[#F5C400]" />
            <div className="mt-3 text-2xl font-extrabold text-[#111E16]">{activities.length}+</div>
            <div className="text-xs text-[#6C8073]">
              {lang === 'km' ? 'សកម្មភាព និងបទពិសោធន៍' : 'Local Experiences'}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 ring-1 ring-[#E6E0D0]">
            <Shield className="h-7 w-7 text-[#054722]" />
            <div className="mt-3 text-2xl font-extrabold text-[#111E16]">{districts.length}</div>
            <div className="text-xs text-[#6C8073]">
              {lang === 'km' ? 'ស្រុក-ក្រុងគ្របដណ្តប់' : 'Battambang Districts'}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
