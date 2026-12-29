import React from 'react';
import {
  Compass,
  Landmark,
  MapPin,
  Mountain,
  ScrollText,
  Sparkles,
  Sun,
  Trees,
  Utensils,
  BedDouble,
  Waves,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'Mountain':
      return <Mountain className={className} />;
    case 'Landmark':
      return <Landmark className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'Waves':
      return <Waves className={className} />;
    case 'Trees':
      return <Trees className={className} />;
    case 'ScrollText':
      return <ScrollText className={className} />;
    case 'Sun':
      return <Sun className={className} />;
    case 'Utensils':
      return <Utensils className={className} />;
    case 'BedDouble':
      return <BedDouble className={className} />;
    default:
      return <MapPin className={className} />;
  }
};
