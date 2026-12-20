export default function ModeTabs({ active }: { active: 'walks' | 'trips' | 'golf' }) {
  return (
    <nav className="mode-tabs">
      <a href="#/walks" className={active === 'walks' ? 'active' : ''}>
        市内漫步
      </a>
      <a href="#/trips" className={active === 'trips' ? 'active' : ''}>
        周边一日游
      </a>
      <a href="#/golf" className={active === 'golf' ? 'active' : ''}>
        高尔夫
      </a>
    </nav>
  );
}
