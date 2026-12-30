import { Fragment } from "react";

/** Splits a phrase so that it can be inked in word by word. See Motion. */
export function Words({ children }: { children: string }) {
  return children.split(" ").map((word, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span data-word>{word}</span>
    </Fragment>
  ));
}
