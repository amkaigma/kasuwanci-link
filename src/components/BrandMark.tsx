export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="6"
          fill={light ? '#FAF7F0' : '#0F2E22'}
        />
        <path
          d="M11.5 10.5C11.5 8.84315 12.8431 7.5 14.5 7.5H19.5C21.1569 7.5 22.5 8.84315 22.5 10.5V15.5C22.5 17.1569 21.1569 18.5 19.5 18.5H17.5"
          stroke={light ? '#0F2E22' : '#FAF7F0'}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M20.5 21.5C20.5 23.1569 19.1569 24.5 17.5 24.5H12.5C10.8431 24.5 9.5 23.1569 9.5 21.5V16.5C9.5 14.8431 10.8431 13.5 12.5 13.5H14.5"
          stroke="#C59B48"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display text-lg font-semibold tracking-tight ${
          light ? 'text-[#FAF7F0]' : 'text-[#0F2E22]'
        }`}
      >
        KASUWANCI LINK
      </span>
    </span>
  );
}
