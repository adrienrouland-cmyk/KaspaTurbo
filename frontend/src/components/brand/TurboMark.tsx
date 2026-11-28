/**
 * Turbo Finance mark ("Sillage"): a slanted heavy lowercase t, a pixel trail
 * dissolving behind its crossbar, and an orange core where the bars cross.
 * The body uses currentColor so the same mark works on dark and light grounds.
 * Use `small` under 32px: it drops the trail.
 */
type Props = {
  size?: number;
  small?: boolean;
  className?: string;
  title?: string;
};

const TRAIL: [number, number, number][] = [
  // x, y, size (upright coordinates, before skew)
  [29, 38.5, 5],
  [29, 45, 5],
  [29, 51.5, 5],
  [22.5, 40, 4],
  [22.5, 50, 4],
  [16.5, 45.5, 3.2],
  [11, 40.5, 2.6],
  [11, 52, 2.6],
  [6, 47, 2],
];

export function TurboMark({ size = 32, small = false, className, title = "Turbo Finance" }: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={className}
    >
      <g transform="translate(9.88 -4) skewX(-10)" fill="currentColor">
        <rect x="50" y="26" width="21" height="76" rx="3" />
        <rect x="36" y="38" width="50" height="19" rx="3" />
        <rect x="50" y="83" width="38" height="19" rx="3" />
        {!small &&
          TRAIL.map(([x, y, s]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width={s} height={s} rx={s * 0.12} />
          ))}
        <rect x="55.5" y="42.5" width="10" height="10" rx="1" fill="var(--turbo, #FF6A13)" />
      </g>
    </svg>
  );
}

export function TurboLockup({ size = 28 }: { size?: number }) {
  return (
    <span className="lockup">
      <TurboMark size={size} small={size < 32} />
      <span className="lockup-word">
        Turbo <span className="lockup-soft">Finance</span>
      </span>
    </span>
  );
}
