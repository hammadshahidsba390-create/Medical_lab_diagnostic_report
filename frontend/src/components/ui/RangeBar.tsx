interface RangeBarProps {
  value: number;
  rangeLow: number;
  rangeHigh: number;
  alternative: string;
}

export function RangeBar({ value, rangeLow, rangeHigh, alternative }: RangeBarProps) {
  const width = Math.max(rangeHigh - rangeLow, 1);
  const min = rangeLow - width / 2;
  const max = rangeHigh + width / 2;
  const scale = max - min;
  const marker = Math.min(100, Math.max(0, ((value - min) / scale) * 100));

  return (
    <div role="img" aria-label={alternative} className="relative mt-4 h-2.5 overflow-visible rounded-full bg-slate-200">
      <span
        aria-hidden="true"
        className="absolute inset-y-0 rounded-full bg-emerald-200"
        style={{
          left: String(((rangeLow - min) / scale) * 100) + "%",
          width: String(((rangeHigh - rangeLow) / scale) * 100) + "%",
        }}
      />
      <span
        aria-hidden="true"
        className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-navy-900 shadow"
        style={{ left: String(marker) + "%" }}
      />
    </div>
  );
}
