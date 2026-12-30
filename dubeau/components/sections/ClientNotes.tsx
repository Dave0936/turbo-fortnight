import { Line } from "@/components/Line";
import { clientNotes, type ClientNote } from "@/content/site";

const placeholders: ClientNote[] = [
  { quote: "[A client’s own words about their colour, copied exactly]", name: "[Name]", service: "[service]" },
  { quote: "[A client’s own words about the visit, copied exactly]", name: "[Name]", service: "[service]" },
];

/** Left out of the production build until there are real quotes to print. */
export function ClientNotes() {
  const notes = clientNotes.length
    ? clientNotes
    : process.env.NODE_ENV === "production"
      ? []
      : placeholders;
  if (!notes.length) return null;
  return (
    <section
      aria-labelledby="notes"
      className="issue-grid items-start gap-y-8 px-margin py-[clamp(3.5rem,4.2vw,6.5rem)]"
    >
      <h2
        id="notes"
        data-head
        className="caps text-[clamp(2.875rem,5vw,5.75rem)] leading-[0.88] tracking-[-0.015em] lg:col-span-4"
      >
        <Line>Client</Line>{" "}
        <Line className="voice ml-[0.62em] pb-[0.1em] text-[1.5em] leading-[0.64]">notes</Line>
      </h2>
      <div className="grid gap-x-6 gap-y-8 lg:col-span-8 lg:grid-cols-2">
        {notes.map((note) => (
          <figure key={note.quote} className="grid content-start gap-3.5">
            <blockquote className="font-display text-title italic leading-[1.18]">
              {note.quote}
            </blockquote>
            <figcaption className="text-meta text-muted">
              {note.name}, {note.service}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
