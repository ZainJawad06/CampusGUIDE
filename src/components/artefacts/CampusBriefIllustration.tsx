export function CampusBriefIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 156"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Soft arched architectural background columns */}
      <rect x="114" y="14" width="16" height="128" rx="8" fill="#F8F7F3" opacity="0.6" />
      <rect x="136" y="28" width="16" height="114" rx="8" fill="#F8F7F3" opacity="0.55" />
      <rect x="158" y="42" width="14" height="100" rx="7" fill="#F8F7F3" opacity="0.45" />

      {/* Organic curved hillside / campus arch */}
      <path
        d="M12 152C28 110 66 84 114 84C144 84 166 98 178 122V156H12V152Z"
        fill="#DDD6C7"
        opacity="0.7"
      />

      {/* Warm taupe & espresso abstract scholar / traveller silhouette */}
      <path
        d="M52 156C56 116 82 86 116 86C145 86 168 106 174 140V156H52Z"
        fill="#3D3225"
      />
      <path
        d="M54 156C68 124 94 108 122 114C140 118 156 132 162 156H54Z"
        fill="#534434"
      />

      {/* Gentle botanical leaf / folio accent */}
      <path
        d="M36 156C36 132 54 114 78 112C76 134 58 152 36 156Z"
        fill="#8E7B62"
      />
      <path
        d="M38 154C52 138 64 126 76 114"
        stroke="#F8F7F3"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Head & warm sunlit face */}
      <circle cx="109" cy="64" r="14" fill="#D5A67E" />
      <path
        d="M94 61C94 50 104 43 115 46C124 48 126 57 123 64C118 59 112 58 106 60C102 62 98 66 95 66C94 65 94 63 94 61Z"
        fill="#25211C"
      />
      {/* Open campus map / guide folio held in hand */}
      <path
        d="M58 126L86 118L94 138L66 146L58 126Z"
        fill="#F8F7F3"
        stroke="#3D3225"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M66 131L80 127" stroke="#A5937A" strokeWidth="2" strokeLinecap="round" />
      <path d="M68 137L82 133" stroke="#AD4027" strokeWidth="2" strokeLinecap="round" />

      {/* Warm cream highlight dots */}
      <circle cx="144" cy="112" r="2.5" fill="#F8F7F3" opacity="0.5" />
      <circle cx="152" cy="120" r="2" fill="#F8F7F3" opacity="0.4" />
    </svg>
  );
}
