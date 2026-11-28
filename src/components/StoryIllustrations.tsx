import React from 'react';

export const SnowWhiteCastleIllustration: React.FC<{ className?: string }> = ({
  className = 'w-full h-auto',
}) => (
  <svg
    viewBox="0 0 400 220"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Princess in an enchanted green forest with a glowing spellbook and a red apple"
  >
    {/* Enchanted Forest Backdrop */}
    <rect x="0" y="0" width="400" height="220" rx="16" fill="#EAF3E9" />
    <circle cx="320" cy="48" r="28" fill="#FEF9EF" fillOpacity="0.9" />

    {/* Forest trees */}
    <path d="M0 165C55 130 110 142 175 160C245 180 315 138 400 154V220H0V165Z" fill="#C6DEC8" />
    <path d="M0 184C90 165 180 178 270 190C320 196 365 182 400 186V220H0V184Z" fill="#95D5A9" fillOpacity="0.55" />

    {/* Left & Right Pine Trees */}
    <path d="M44 166L72 96L100 166H44Z" fill="#1F5E3B" />
    <path d="M52 128L72 78L92 128H52Z" fill="#004626" />
    <path d="M300 166L330 92L360 166H300Z" fill="#1F5E3B" />
    <path d="M310 124L330 74L350 124H310Z" fill="#004626" />

    {/* Distant Witch's Castle */}
    <rect x="230" y="88" width="54" height="72" rx="3" fill="#F8F3E9" stroke="#C0C9BF" strokeWidth="1.5" />
    <path d="M226 88L257 52L288 88H226Z" fill="#652931" />
    <path d="M248 160V132C248 127 252 123 257 123C262 123 266 127 266 132V160H248Z" fill="#1D1C16" />

    {/* Glowing Open Spellbook */}
    <g transform="translate(118, 122)">
      <ellipse cx="64" cy="48" rx="68" ry="18" fill="#95D5A9" fillOpacity="0.35" />
      <path d="M10 22C28 16 48 18 64 26V64C48 56 28 54 10 60V22Z" fill="#FFFFFF" stroke="#004626" strokeWidth="2" />
      <path d="M118 22C100 16 80 18 64 26V64C80 56 100 54 118 60V22Z" fill="#FFFFFF" stroke="#004626" strokeWidth="2" />
      <path d="M22 32H48M22 41H48M78 32H106M78 41H106" stroke="#B51A1E" strokeWidth="2" strokeLinecap="round" />
    </g>

    {/* Magic Red Apple */}
    <g transform="translate(174, 68)">
      <circle cx="24" cy="28" r="24" fill="#FFEDEA" />
      <path d="M24 12C17 7 7 12 7 24C7 37 16 44 24 42C32 44 41 37 41 24C41 12 31 7 24 12Z" fill="#B51A1E" />
      <path d="M14 18C12.5 21 12.5 25 14 28" stroke="#FFDAD6" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 12C24 8 27 5 30 4" stroke="#652931" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M25 10C30 6 36 8 36 12C32 14 28 13 25 10Z" fill="#004626" />
    </g>

    {/* Sparkles */}
    <path d="M148 64L151 71L158 74L151 77L148 84L145 77L138 74L145 71L148 64Z" fill="#B51A1E" />
    <path d="M294 44L296 49L301 51L296 53L294 58L292 53L287 51L292 49L294 44Z" fill="#004626" />
  </svg>
);

export const FairyCoachAvatar: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Fairy Coach character icon"
  >
    <circle cx="40" cy="40" r="38" fill="#EAF3E9" stroke="#C0C9BF" strokeWidth="1.5" />
    <path d="M22 36C12 28 10 42 20 48C14 52 18 60 28 54" fill="#FFFFFF" stroke="#004626" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M58 36C68 28 70 42 60 48C66 52 62 60 52 54" fill="#FFFFFF" stroke="#004626" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M25 60C27 48 33 44 40 44C47 44 53 48 55 60H25Z" fill="#004626" />
    <circle cx="40" cy="34" r="12" fill="#FDE6D8" stroke="#C0C9BF" strokeWidth="1" />
    <path d="M28 33C28 24 33 20 40 20C47 20 52 24 52 33C48 28 44 27 40 27C36 27 32 28 28 33Z" fill="#652931" />
    <path d="M33 21L40 14L47 21" stroke="#B51A1E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="36" cy="34" r="1.5" fill="#1D1C16" />
    <circle cx="44" cy="34" r="1.5" fill="#1D1C16" />
    <path d="M37 39C38.5 40.5 41.5 40.5 43 39" stroke="#B51A1E" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M56 54L65 36" stroke="#652931" strokeWidth="2" strokeLinecap="round" />
    <path d="M66 30L67.5 34L71.5 35.5L67.5 37L66 41L64.5 37L60.5 35.5L64.5 34L66 30Z" fill="#B51A1E" />
  </svg>
);

export const SpellbookIcon: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="8" y="10" width="48" height="44" rx="12" fill="#EAF3E9" stroke="#C0C9BF" strokeWidth="1.5" />
    <path d="M18 20H30C31.5 20 32 21 32 22V44C32 43 30.5 42 29 42H18V20Z" fill="#FFFFFF" stroke="#004626" strokeWidth="1.5" />
    <path d="M46 20H34C32.5 20 32 21 32 22V44C32 43 33.5 42 35 42H46V20Z" fill="#FFFFFF" stroke="#004626" strokeWidth="1.5" />
    <path d="M22 27H28M22 33H28M36 27H42M36 33H42" stroke="#B51A1E" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const MagicMirrorIcon: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="8" y="8" width="48" height="48" rx="14" fill="#EAF3E9" stroke="#C0C9BF" strokeWidth="1.5" />
    <ellipse cx="32" cy="29" rx="12" ry="15" fill="#FFEDEA" stroke="#B51A1E" strokeWidth="2" />
    <path d="M27 24L31 20M26 31L34 23" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    <path d="M32 44V52M26 52H38" stroke="#004626" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
