import React from 'react';

export function DapitLogo({ className = 'h-9 w-auto' }: { className?: string }) {
  return <svg role="img" aria-label="DAPIT" viewBox="0 0 245 62" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <title>DAPIT</title>
    <g fill="currentColor">
      <text x="0" y="49" fontFamily="Georgia, 'Times New Roman', serif" fontSize="51" fontWeight="700" letterSpacing="-4">D</text>
      <path fillRule="evenodd" clipRule="evenodd" d="M75 3C58 3 45 16 45 33c0 14 14 23 30 29 16-6 30-15 30-29C105 16 92 3 75 3Zm0 13a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z" />
      <text x="105" y="49" fontFamily="Georgia, 'Times New Roman', serif" fontSize="51" fontWeight="700" letterSpacing="-3">PIT</text>
    </g>
  </svg>;
}
