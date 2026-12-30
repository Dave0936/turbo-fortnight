import { Fragment } from "react";

/** Sets every ampersand in a heading in Cormorant's italic. */
export function Amp({ children }: { children: string }) {
  const parts = children.split("&");
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <span className="amp">&amp;</span>}
      {part}
    </Fragment>
  ));
}
