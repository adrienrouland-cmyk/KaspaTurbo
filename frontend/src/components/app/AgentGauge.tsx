/** Half-dial: one segment per agent slot, filled = deployed. Fine outer ticks for the instrument feel. */
export function AgentGauge({ deployed, slots }: { deployed: number; slots: number }) {
  const W = 280;
  const cx = W / 2;
  const cy = 138;
  const r = 112;
  const stroke = 16;
  const gap = 0.035; // radians between segments
  const span = Math.PI / slots;

  // rounded: server and browser Math.cos differ in the last digits, which breaks hydration
  const q = (n: number) => Math.round(n * 100) / 100;
  const pt = (theta: number, rad: number) => [q(cx + rad * Math.cos(theta)), q(cy - rad * Math.sin(theta))] as const;

  const seg = (i: number) => {
    const a0 = Math.PI - i * span - gap / 2;
    const a1 = Math.PI - (i + 1) * span + gap / 2;
    const [x0, y0] = pt(a0, r);
    const [x1, y1] = pt(a1, r);
    return `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`;
  };

  const ticks = Array.from({ length: 51 }, (_, i) => Math.PI - (i / 50) * Math.PI);
  const end = Math.PI - deployed * span;
  const [kx, ky] = pt(end + gap / 2, r);

  return (
    <svg viewBox={`0 0 ${W} 156`} className="w-full max-w-[300px]" role="img" aria-label={`${deployed} of ${slots} agent slots deployed`}>
      {ticks.map((a, i) => {
        const [x0, y0] = pt(a, r + 16);
        const [x1, y1] = pt(a, r + (i % 5 === 0 ? 24 : 20));
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#0b0b0c" strokeOpacity={i % 5 === 0 ? 0.35 : 0.15} strokeWidth="1" />;
      })}
      {Array.from({ length: slots }, (_, i) => (
        <path key={i} d={seg(i)} fill="none" strokeWidth={stroke} stroke={i < deployed ? "#0b0b0c" : "#0b0b0c"} strokeOpacity={i < deployed ? 0.9 : 0.08} />
      ))}
      {deployed > 0 && <circle cx={kx} cy={ky} r="7" fill="var(--turbo)" stroke="#fff" strokeWidth="2.5" />}
    </svg>
  );
}
