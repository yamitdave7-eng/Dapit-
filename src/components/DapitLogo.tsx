export function DapitLogo({ className = 'h-9 w-auto' }: { className?: string }) {
  return (
    <svg
      aria-label="DAPIT"
      role="img"
      viewBox="0 0 164 40"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M18 3C9.716 3 3 9.716 3 18c0 11.25 15 20 15 20s15-8.75 15-20C33 9.716 26.284 3 18 3Zm0 20a5 5 0 1 1 0-10 5 5 0 0 1 0 10Z"
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
      />
      <text
        x="42"
        y="29"
        fill="currentColor"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="27"
        fontWeight="700"
        letterSpacing="1.1"
      >
        DAPIT
      </text>
    </svg>
  );
}
