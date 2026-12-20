// A confirm sheet in the app's own style, in place of the browser's confirm().
// const confirm = useConfirm(); if (!(await confirm({ title, body, confirmLabel }))) return;
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Modal } from "./ui";

interface Ask {
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
}
type ConfirmFn = (ask: Ask) => Promise<boolean>;

const Ctx = createContext<ConfirmFn>(async () => false);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<(Ask & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback<ConfirmFn>((ask) => new Promise((resolve) => setOpen({ ...ask, resolve })), []);
  const close = (v: boolean) => {
    open?.resolve(v);
    setOpen(null);
  };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {open && (
        <Modal title={open.title} onClose={() => close(false)}>
          {open.body && <div className="sub1">{open.body}</div>}
          <div className="row wrap" style={{ gap: 10 }}>
            <button className="dw-btn" autoFocus onClick={() => close(true)}>{open.confirmLabel ?? "Yes"}</button>
            <button className="dw-btn dw-btn--outline" onClick={() => close(false)}>{open.cancelLabel ?? "Go back"}</button>
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
