/** Compact Strata lockup for the 232px desktop sidebar. */
export function LogoMark() {
  return (
    <div role="img" aria-label="Strata 跬步" className="relative h-16 w-40 text-foreground">
      <svg aria-hidden="true" viewBox="0 0 160 46" className="absolute inset-x-0 top-0 w-full">
        <defs>
          <linearGradient id="strata-mist" x2="0" y2="1">
            <stop stopColor="#b9e4d8" />
            <stop offset="1" stopColor="#7fb8a6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="url(#strata-mist)">
          <path opacity=".36" d="M1 35Q20 22 32 18C45 13 52 23 65 23L90 42H1Z" />
          <path opacity=".55" d="M18 38C47 36 63 8 78 10S104 25 143 38Z" />
          <path d="M40 42C77 39 96 4 113 4S141 22 160 32V45Z" />
          <path opacity=".68" d="M0 43Q48 15 72 25T150 44Z" />
        </g>
      </svg>
      <span aria-hidden="true" className="absolute bottom-0 left-0 text-[36px] leading-none font-black tracking-[-0.045em]">Strata</span>
    </div>
  )
}
