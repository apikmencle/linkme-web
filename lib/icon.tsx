// Ikon Font Awesome (stylesheet dimuat di app/layout.tsx)
export function Icon({ name, brand, className = '' }: { name: string; brand?: boolean; className?: string }) {
  return <i aria-hidden="true" className={`${brand ? 'fa-brands' : 'fa-solid'} fa-${name} ${className}`} />
}
