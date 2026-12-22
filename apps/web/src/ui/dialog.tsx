import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons.tsx";

/** A dialog on the browser's own element, which keeps the focus inside and gives it back afterwards. */
export function Dialog({ title, above, onClose, children }: { title: string; above?: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  // A layout effect ends while the element is still on the page, which is when it can give the focus back.
  useLayoutEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    (dialog?.querySelector<HTMLElement>("input,textarea") ?? dialog?.querySelector<HTMLElement>(".b"))?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog className="mk" ref={box} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target instanceof Element && event.target.matches(".veil")) onClose(); }}>
      <div className="veil">
        <div className="dlg">
          <button className="sq close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
          {above && <span className="k">{above}</span>}
          <h2>{title}</h2>
          {children}
        </div>
      </div>
    </dialog>
  );
}
