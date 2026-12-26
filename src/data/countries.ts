export interface CountryOption {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
  region: 'gulf' | 'mena' | 'global';
  placeholder: string;
  minDigits: number;
  maxDigits: number;
}

export const COUNTRIES: CountryOption[] = [
  // Gulf / GCC countries prioritized at the top (Qatar default)
  { code: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦', region: 'gulf', placeholder: '5512 3456', minDigits: 8, maxDigits: 8 },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦', region: 'gulf', placeholder: '50 123 4567', minDigits: 9, maxDigits: 9 },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪', region: 'gulf', placeholder: '50 123 4567', minDigits: 9, maxDigits: 9 },
  { code: 'KW', name: 'Kuwait', dialCode: '+965', flag: '🇰🇼', region: 'gulf', placeholder: '5012 3456', minDigits: 8, maxDigits: 8 },
  { code: 'BH', name: 'Bahrain', dialCode: '+973', flag: '🇧🇭', region: 'gulf', placeholder: '3612 3456', minDigits: 8, maxDigits: 8 },
  { code: 'OM', name: 'Oman', dialCode: '+968', flag: '🇴🇲', region: 'gulf', placeholder: '9123 4567', minDigits: 8, maxDigits: 8 },

  // Wider MENA
  { code: 'EG', name: 'Egypt', dialCode: '+20', flag: '🇪🇬', region: 'mena', placeholder: '100 123 4567', minDigits: 10, maxDigits: 10 },
  { code: 'JO', name: 'Jordan', dialCode: '+962', flag: '🇯🇴', region: 'mena', placeholder: '79 123 4567', minDigits: 9, maxDigits: 9 },
  { code: 'LB', name: 'Lebanon', dialCode: '+961', flag: '🇱🇧', region: 'mena', placeholder: '71 123 456', minDigits: 7, maxDigits: 8 },
  { code: 'IQ', name: 'Iraq', dialCode: '+964', flag: '🇮🇶', region: 'mena', placeholder: '770 123 4567', minDigits: 10, maxDigits: 10 },
  { code: 'MA', name: 'Morocco', dialCode: '+212', flag: '🇲🇦', region: 'mena', placeholder: '612 345 678', minDigits: 9, maxDigits: 9 },
  { code: 'TR', name: 'Turkey', dialCode: '+90', flag: '🇹🇷', region: 'mena', placeholder: '532 123 4567', minDigits: 10, maxDigits: 10 },

  // Global countries commonly connected with Gulf region
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳', region: 'global', placeholder: '98765 43210', minDigits: 10, maxDigits: 10 },
  { code: 'PK', name: 'Pakistan', dialCode: '+92', flag: '🇵🇰', region: 'global', placeholder: '300 1234567', minDigits: 10, maxDigits: 10 },
  { code: 'BD', name: 'Bangladesh', dialCode: '+880', flag: '🇧🇩', region: 'global', placeholder: '1712 345678', minDigits: 10, maxDigits: 10 },
  { code: 'NP', name: 'Nepal', dialCode: '+977', flag: '🇳🇵', region: 'global', placeholder: '984 1234567', minDigits: 10, maxDigits: 10 },
  { code: 'LK', name: 'Sri Lanka', dialCode: '+94', flag: '🇱🇰', region: 'global', placeholder: '71 234 5678', minDigits: 9, maxDigits: 9 },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: '🇵🇭', region: 'global', placeholder: '917 123 4567', minDigits: 10, maxDigits: 10 },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧', region: 'global', placeholder: '7700 900123', minDigits: 10, maxDigits: 10 },
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸', region: 'global', placeholder: '415 555 0142', minDigits: 10, maxDigits: 10 },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦', region: 'global', placeholder: '416 555 0198', minDigits: 10, maxDigits: 10 },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪', region: 'global', placeholder: '151 23456789', minDigits: 10, maxDigits: 11 },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', region: 'global', placeholder: '6 12 34 56 78', minDigits: 9, maxDigits: 9 },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬', region: 'global', placeholder: '8123 4567', minDigits: 8, maxDigits: 8 },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾', region: 'global', placeholder: '12 345 6789', minDigits: 9, maxDigits: 10 },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺', region: 'global', placeholder: '412 345 678', minDigits: 9, maxDigits: 9 },
];

export const DEFAULT_COUNTRY = COUNTRIES[0]; // Qatar (+974)
