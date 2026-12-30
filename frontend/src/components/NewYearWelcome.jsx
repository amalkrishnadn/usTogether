import { newYearSeason } from '../utils/newYearSeason';

function FestiveArtwork() {
  return (
    <div className="new-year-art" aria-hidden="true">
      <svg viewBox="0 0 310 160" fill="none" focusable="false">
        <g stroke="#E9C98A" strokeLinecap="round" strokeWidth="1.5">
          <g className="new-year-spark" style={{ transformOrigin: '212px 45px' }}>
            <path d="M212 13v16m0 32v16m-32-32h16m32 0h16m-55-23 12 12m22 22 12 12m-46 0 12-12m22-22 12-12" />
            <circle cx="212" cy="45" r="4" fill="#E9C98A" />
          </g>
          <g className="new-year-spark new-year-spark-delay" style={{ transformOrigin: '272px 105px' }}>
            <path d="M272 87v9m0 18v9m-18-18h9m18 0h9m-31-13 7 7m12 12 7 7m-26 0 7-7m12-12 7-7" stroke="#DFA6AC" />
            <circle cx="272" cy="105" r="2.5" fill="#DFA6AC" stroke="none" />
          </g>
          <path d="M46 25v16m-8-8h16M149 119v14m-7-7h14M285 15v12m-6-6h12M21 118v12m-6-6h12" opacity=".72" />
          <path d="m96 11 5 9m19 123 6-8m111 10 7-7m57-70-5 4M66 140l-6 6" stroke="#DFA6AC" />
        </g>
        <g fill="#E9C98A" opacity=".9">
          <circle cx="80" cy="34" r="2"/><circle cx="160" cy="21" r="2.2"/><circle cx="238" cy="128" r="2"/>
          <circle cx="12" cy="72" r="1.8"/><circle cx="293" cy="138" r="1.7"/>
        </g>
      </svg>
      <span className="new-year-number">2027</span>
    </div>
  );
}

export default function NewYearWelcome({ compact = false, loading = false }) {
  const season = newYearSeason();
  if (!season) return null;
  const title = season === 'upcoming' ? 'Here’s to 2027, together.' : 'Happy New Year, together!';
  return (
    <section className={`new-year-welcome ${compact ? 'new-year-compact' : ''}`} aria-label="New Year 2027 greeting">
      <FestiveArtwork />
      <div className="new-year-copy">
        <p className="new-year-eyebrow"><span aria-hidden="true">✦</span> A NEW CHAPTER FOR TWO</p>
        <h2>{title}</h2>
        <p className="new-year-subtitle">New dreams. Little wins. More memories to make.</p>
        {loading && <p className="new-year-loading" role="status"><span aria-hidden="true" /> Getting your shared space ready…</p>}
      </div>
    </section>
  );
}
