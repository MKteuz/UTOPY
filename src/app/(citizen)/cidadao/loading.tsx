export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      <span className="skeleton" style={{ height: 40, width: "40%" }} />
      <div className="stats">{[0, 1, 2, 3].map((i) => <span key={i} className="skeleton" style={{ height: 120, borderRadius: 18 }} />)}</div>
      <span className="skeleton" style={{ height: 280, borderRadius: 26 }} />
    </div>
  );
}
