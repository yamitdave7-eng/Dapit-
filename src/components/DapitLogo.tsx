export function DapitLogo({ className = 'h-9 w-auto' }: { className?: string }) {
  return (
    <img
      src="/dapit-logo.svg"
      alt="DAPIT"
      className={`${className} dark:brightness-0 dark:invert`}
    />
  );
}
