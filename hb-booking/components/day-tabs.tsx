import Link from "next/link";
import { dayLabels } from "@/lib/time";

export function DayTabs({
  days,
  selected,
  today,
  hrefFor,
}: {
  days: string[];
  selected: string;
  today: string;
  hrefFor: (day: string) => string;
}) {
  return (
    <nav className="day-tabs" aria-label="Choose a day">
      {days.map((d) => {
        const l = dayLabels(d, today);
        return (
          <Link
            key={d}
            href={hrefFor(d)}
            scroll={false}
            className="day-tab"
            aria-current={d === selected ? "date" : undefined}
            aria-label={l.isToday ? `Today, ${l.long}` : l.long}
          >
            <span className="day-tab-label">{l.isToday ? "Today" : l.short}</span>
            <span className="day-tab-num">{l.num}</span>
          </Link>
        );
      })}
    </nav>
  );
}
