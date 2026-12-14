export function Logo({ light = false, size = 26 }: { light?: boolean; size?: number }) {
  return (
    <span className="font-display font-extrabold tracking-tight" style={{ fontSize: size, lineHeight: 1, color: light ? "#fff" : "var(--color-plum)" }}>
      oxp<span className="ml-0.5 inline-block rounded-full bg-marigold align-baseline" style={{ width: size * 0.3, height: size * 0.3 }} />
    </span>
  );
}
