// Andamento della cassa di una squadra: saldo dopo ogni giorno con movimenti (disegnato a gradini).
export default function GraficoCassa({ punti }: { punti: { giorno: string; cassa: number }[] }) {
  if (punti.length < 2) return <p className="text-sm text-slate-400">Servono almeno due giorni con movimenti per il grafico.</p>;
  const W = 320, H = 150, sx = 30, dx = 8, sy = 12, dy = 22;
  const t = punti.map((p) => new Date(p.giorno).getTime());
  const oggi = Date.now();
  const t0 = t[0], t1 = Math.max(oggi, t[t.length - 1]);
  const vals = punti.map((p) => p.cassa);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals, 1);
  const x = (v: number) => sx + ((v - t0) / Math.max(1, t1 - t0)) * (W - sx - dx);
  const y = (v: number) => sy + (1 - (v - lo) / Math.max(1, hi - lo)) * (H - sy - dy);
  let d = `M${x(t[0])},${y(vals[0])}`;
  for (let i = 1; i < punti.length; i++) d += ` H${x(t[i])} V${y(vals[i])}`;
  d += ` H${x(t1)}`;
  const mesi: number[] = [];
  const m = new Date(t0); m.setDate(1); m.setMonth(m.getMonth() + 1);
  while (m.getTime() <= t1) { mesi.push(m.getTime()); m.setMonth(m.getMonth() + 1); }
  const passo = Math.max(1, Math.ceil(mesi.length / 6));
  const fmt = (v: number) => new Date(v).toLocaleDateString("it-IT", { month: "short" });
  const ultimo = vals[vals.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Andamento della cassa">
      {[lo, Math.round((lo + hi) / 2), hi].map((v) => (
        <g key={v}>
          <line x1={sx} x2={W - dx} y1={y(v)} y2={y(v)} stroke="#1e293b" strokeWidth={1} />
          <text x={sx - 4} y={y(v) + 3} textAnchor="end" fontSize={9} fill="#64748b">{v}</text>
        </g>
      ))}
      {lo < 0 && <line x1={sx} x2={W - dx} y1={y(0)} y2={y(0)} stroke="#f43f5e" strokeDasharray="3 3" strokeWidth={1} />}
      {mesi.filter((_, i) => i % passo === 0).map((v) => (
        <text key={v} x={x(v)} y={H - 6} textAnchor="middle" fontSize={9} fill="#64748b">{fmt(v)}</text>
      ))}
      <path d={d} fill="none" stroke="#38bdf8" strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(t1)} cy={y(ultimo)} r={3} fill="#38bdf8" />
      <text x={x(t1) - 4} y={y(ultimo) - 6} textAnchor="end" fontSize={10} fill="#e2e8f0" fontWeight={600}>{ultimo}</text>
    </svg>
  );
}
