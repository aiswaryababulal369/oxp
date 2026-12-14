/** Illustrated cover art per category (inline SVG, so the static demo has no remote images). */
import type { CategoryCode } from "@/lib/api/types";

const SKY: Record<CategoryCode, [string, string]> = {
  SHIKARA: ["#F2A900", "#C2410C"],
  KAYAK: ["#FCD9A8", "#7DD3C0"],
  EBIKE: ["#F1E8FA", "#B794D6"],
  CANOE: ["#E6F4EA", "#9BD3AE"],
  HOUSEBOAT_DAY: ["#FFE7B3", "#F59E0B"],
};

export function ListingArt({ category, seed = 0, className = "" }: { category: CategoryCode; seed?: number; className?: string }) {
  const [a, b] = SKY[category];
  const gid = `g-${category}-${seed}`;
  const palms = [40, 95, 300, 350].map((x, i) => x + ((seed * 13 + i * 7) % 20));
  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={`${category.toLowerCase()} illustration`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="400" height="220" fill={`url(#${gid})`} />
      {category !== "EBIKE" && <circle cx={260 + (seed % 5) * 12} cy="92" r="30" fill="#FFF4D6" opacity=".85" />}
      {category === "EBIKE" ? (
        <>
          <rect y="150" width="400" height="70" fill="#5B1A8C" opacity=".25" />
          <path d="M0 150h400" stroke="#3D0066" strokeWidth="3" opacity=".4" />
          {[60, 140, 220, 300].map((x) => (
            <path key={x} d={`M${x} 150v-${50 + (x % 30)}h40v${50 + (x % 30)}`} fill="#3D0066" opacity=".22" />
          ))}
          <g transform="translate(150 118)" stroke="#24003D" strokeWidth="5" fill="none" strokeLinecap="round">
            <circle cx="0" cy="40" r="22" />
            <circle cx="88" cy="40" r="22" />
            <path d="M0 40 L30 6 L70 6 L88 40 M30 6 L46 40 L70 6 M62 -6h16" />
          </g>
        </>
      ) : (
        <>
          <path d="M0 140 Q100 128 200 140 T400 138 V220 H0Z" fill="#0B5C6B" opacity=".85" />
          <path d="M0 165 Q90 155 190 166 T400 162" stroke="#E3F3F5" strokeWidth="2" fill="none" opacity=".5" />
          <path d="M0 188 Q110 178 210 190 T400 186" stroke="#E3F3F5" strokeWidth="2" fill="none" opacity=".35" />
          {palms.map((x, i) => (
            <g key={i} transform={`translate(${x} ${i % 2 ? 140 : 136})`} fill="#17663A" opacity=".9">
              <path d={`M0 0 Q${i % 2 ? 6 : -6} -40 ${i % 2 ? 2 : -2} -70`} stroke="#3B2A1A" strokeWidth="4" fill="none" />
              <path d="M0 -70 q-30 -2 -40 14 q18 -16 40 -14 q-10 -26 -34 -30 q24 6 34 30 q8 -26 34 -28 q-24 8 -34 28 q30 -6 42 12 q-16 -14 -42 -12z" />
            </g>
          ))}
          {category === "KAYAK" ? (
            <g transform="translate(160 146)">
              <path d="M0 8 Q40 0 80 8 Q40 16 0 8Z" fill="#F2A900" />
              <circle cx="40" cy="0" r="6" fill="#24003D" />
              <path d="M20 -14 L60 14" stroke="#24003D" strokeWidth="3" />
            </g>
          ) : category === "HOUSEBOAT_DAY" ? (
            <g transform="translate(120 112)">
              <path d="M0 36 Q80 50 160 36 L150 48 Q80 58 10 48Z" fill="#3B2A1A" />
              <path d="M14 36 Q20 6 80 2 Q140 6 146 36Z" fill="#C8A36B" />
              <path d="M30 34 Q36 14 80 12 Q124 14 130 34" stroke="#7A4B00" strokeWidth="2" fill="none" />
            </g>
          ) : (
            <g transform="translate(140 130)">
              <path d="M0 14 Q60 26 120 14 L112 22 Q60 32 8 22Z" fill="#3B2A1A" />
              {category === "SHIKARA" && <path d="M24 14 V-4 H96 V14 M20 -4 Q60 -18 100 -4" stroke="#F2A900" strokeWidth="4" fill="#3D0066" />}
              {category === "CANOE" && <path d="M90 12 L104 -34" stroke="#3B2A1A" strokeWidth="3" />}
            </g>
          )}
        </>
      )}
    </svg>
  );
}
