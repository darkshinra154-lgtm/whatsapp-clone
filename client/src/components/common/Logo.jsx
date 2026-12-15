export function Logo({ size = 40, withText = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#075E54" />
        <path d="M32 13c-10.5 0-19 7.8-19 17.4 0 5 2.3 9.5 6 12.7L17 51l9-3.3c1.9.5 3.9.8 6 .8 10.5 0 19-7.8 19-17.4S42.5 13 32 13z" fill="#25D366" />
        <circle cx="24.5" cy="31" r="3" fill="#fff" />
        <circle cx="32" cy="31" r="3" fill="#fff" />
        <circle cx="39.5" cy="31" r="3" fill="#fff" />
      </svg>
      {withText && <span className="text-xl font-semibold tracking-tight">Chatly</span>}
    </span>
  );
}
