import React from 'react';
import type { Language } from '../../types';
import { VEHICLE_META, type VehicleType } from '../../types/liveFriends';

interface VehicleSelectorProps {
  value: VehicleType;
  onChange: (v: VehicleType) => void;
  lang: Language;
  compact?: boolean;
}

const VEHICLES: VehicleType[] = ['car', 'motorcycle', 'bicycle', 'walking'];

export const VehicleSelector: React.FC<VehicleSelectorProps> = ({
  value,
  onChange,
  lang,
  compact = false,
}) => {
  return (
    <div className="grid grid-cols-4 gap-2">
      {VEHICLES.map((v) => {
        const meta = VEHICLE_META[v];
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            className={`flex flex-col items-center justify-center rounded-2xl border transition ${
              compact ? 'py-2 px-1' : 'py-3 px-2'
            } ${
              active
                ? 'border-[#054722] bg-[#E5F3EA] text-[#054722] shadow-sm'
                : 'border-[#E6E0D0] bg-white text-[#43564A] hover:bg-[#FAF9F5]'
            }`}
          >
            <span className={compact ? 'text-lg' : 'text-2xl'}>{meta.emoji}</span>
            <span className="mt-1 truncate text-[11px] font-bold">
              {lang === 'km' ? meta.labelKm : meta.labelEn}
            </span>
          </button>
        );
      })}
    </div>
  );
};
