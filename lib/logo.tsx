export function Logo() {
  return (
    <span className="flex items-center gap-2 text-2xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-head)' }}>
      <svg width="38" height="38" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="32" fill="#0d1333" />
        <rect x="17" y="10" width="14" height="44" rx="7" fill="none" stroke="#fff" strokeWidth="6" />
        <rect x="24" y="14" width="27" height="22" rx="11" fill="none" stroke="#c8f53c" strokeWidth="6" />
        <path d="M31 18V28" stroke="#fff" strokeWidth="6" />
      </svg>
      <span>pixy<span className="text-lime">url</span></span>
    </span>
  )
}
