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
    <section aria-labelledby="notes" className="spread py-chapter">
      <h2 id="notes" data-head className="caps text-chapter">
        <Line>Client notes</Line>
      </h2>
      <div className="grid gap-rest">
        {notes.map((note) => (
          <figure key={note.quote} className="grid gap-6">
            <blockquote className="say text-[clamp(1.75rem,2.7vw,3.5rem)] leading-[1.3]">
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
