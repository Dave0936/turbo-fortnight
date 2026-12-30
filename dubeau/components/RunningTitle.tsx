/**
 * A chapter title set wider than the page and drawn across it by the scroll. It
 * sits over the top of whatever follows. Screen readers get one plain heading.
 */
export function RunningTitle({ children }: { children: string }) {
  return (
    <>
      <h2 className="sr-only">{children}</h2>
      <div
        aria-hidden="true"
        className="caps running pointer-events-none relative z-20 mb-[-0.52em] flex justify-center overflow-hidden tracking-[0.01em]"
      >
        <div data-run className="flex flex-none gap-[0.5em]">
          <span>{children}</span>
          <span>{children}</span>
          <span>{children}</span>
        </div>
      </div>
    </>
  );
}
