/** "4 of 6", with a dot for each pick: filled where the grades agree. */
export function MatchDots({ match, spots, className = "" }: { match: number; spots: number; className?: string }) {
  return (
    <span className={`flex items-center gap-3 ${className}`}>
      <span aria-hidden className="flex min-w-0 flex-wrap gap-1 sm:gap-1.5">
        {Array.from({ length: spots }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 w-2.5 rounded-full sm:h-3 sm:w-3 ${i < match ? "bg-brand" : "border-2 border-white/30"}`}
          />
        ))}
      </span>
      <span className="ml-auto whitespace-nowrap text-[15px] font-normal tabular-nums text-soft">
        {match} of {spots}
      </span>
    </span>
  );
}
