import { closedDays, hours } from "@/content/site";

export function Hours({ className = "" }: { className?: string }) {
  return (
    <dl className={`grid grid-cols-[1fr_auto] gap-x-8 tabular-nums ${className}`}>
      {hours.map((slot) => (
        <div key={slot.day} className="col-span-2 grid grid-cols-subgrid">
          <dt>{slot.day}</dt>
          <dd>
            {slot.opens}–{slot.closes}
          </dd>
        </div>
      ))}
      {closedDays.map((day) => (
        <div key={day} className="col-span-2 grid grid-cols-subgrid">
          <dt>{day}</dt>
          <dd>Closed</dd>
        </div>
      ))}
    </dl>
  );
}
