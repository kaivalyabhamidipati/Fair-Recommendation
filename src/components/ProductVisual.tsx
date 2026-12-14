import { useState } from 'react';

interface ProductVisualProps {
  imageUrl?: string;
  visualStyle?: string;
  title: string;
  category: string;
  className?: string;
}

function StudioSvgFallback({
  visualStyle = 'minimal',
  category,
}: {
  visualStyle?: string;
  category: string;
}) {
  const style = visualStyle.toLowerCase();

  if (style === 'lamp' || category === 'Lighting') {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="240" fill="#EFEFEA" />
        <ellipse cx="160" cy="196" rx="68" ry="10" fill="#D9D7CE" />
        <rect x="128" y="182" width="64" height="10" rx="2" fill="#2A2E33" />
        <rect x="155" y="98" width="10" height="84" fill="#B5945B" />
        <path d="M110 98 C110 64, 210 64, 210 98 Z" fill="#E6E1D5" stroke="#B5945B" strokeWidth="2.5" />
        <path d="M122 100 L102 152 L218 152 L198 100 Z" fill="#F8F1DC" opacity="0.5" />
      </svg>
    );
  }

  if (style === 'textile' || category === 'Textiles') {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="240" fill="#ECEBE6" />
        <rect x="64" y="66" width="192" height="110" rx="4" fill="#DCD7CB" />
        <rect x="64" y="90" width="192" height="4" fill="#C4BCAE" />
        <rect x="64" y="114" width="192" height="4" fill="#C4BCAE" />
        <rect x="64" y="138" width="192" height="4" fill="#C4BCAE" />
        <rect x="82" y="54" width="156" height="24" rx="3" fill="#E9E5DC" stroke="#CFC8BA" />
        <line x1="64" y1="176" x2="256" y2="176" stroke="#B8B0A0" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
    );
  }

  if (style === 'walnut' || style === 'ledger' || category === 'Desk & Hardware') {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="240" fill="#F0EFEA" />
        <rect x="60" y="112" width="200" height="58" rx="6" fill="#6E4B32" />
        <rect x="72" y="122" width="108" height="38" rx="3" fill="#5A3C27" />
        <rect x="190" y="122" width="58" height="38" rx="3" fill="#C6A664" />
        <rect x="198" y="128" width="42" height="8" rx="2" fill="#232629" />
        <rect x="84" y="88" width="84" height="34" rx="2" fill="#F8F7F2" stroke="#D5D1C8" />
      </svg>
    );
  }

  if (style === 'candle' || style === 'apothecary' || category === 'Apothecary') {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="240" fill="#EEECE6" />
        <ellipse cx="160" cy="192" rx="60" ry="8" fill="#D5D1C7" />
        <rect x="122" y="92" width="76" height="96" rx="4" fill="#7D4E24" />
        <rect x="136" y="76" width="48" height="16" rx="2" fill="#2B2E31" />
        <rect x="130" y="116" width="60" height="52" fill="#F6F4EE" />
        <line x1="142" y1="134" x2="178" y2="134" stroke="#8C857B" strokeWidth="2" />
        <line x1="146" y1="146" x2="174" y2="146" stroke="#B5AFA6" strokeWidth="1.5" />
      </svg>
    );
  }

  // Default: Ceramics & Dining / vessel
  return (
    <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
      <rect width="320" height="240" fill="#EFEFEA" />
      <ellipse cx="160" cy="192" rx="64" ry="9" fill="#D6D3C9" />
      <path d="M114 96 C110 154, 124 186, 160 186 C196 186, 210 154, 206 96 Z" fill="#D8D2C5" stroke="#B9B1A2" strokeWidth="2" />
      <ellipse cx="160" cy="96" rx="46" ry="10" fill="#C4BDB0" />
      <circle cx="142" cy="126" r="1.5" fill="#7C756A" />
      <circle cx="172" cy="144" r="1.5" fill="#7C756A" />
      <circle cx="152" cy="158" r="1.5" fill="#7C756A" />
      <circle cx="182" cy="118" r="1.5" fill="#7C756A" />
    </svg>
  );
}

export function ProductVisual({
  imageUrl,
  visualStyle,
  title,
  category,
  className = '',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EFEFEA] ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EFEFEA] ${className}`}>
      <StudioSvgFallback visualStyle={visualStyle} category={category} />
    </div>
  );
}
