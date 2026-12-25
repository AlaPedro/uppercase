import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

type Props = {
  title: string;
  onClose: () => void;
  ref?: RefObject<HTMLDialogElement | null>;
  children: ReactNode;
};

/**
 * Para fechar, chame `ref.current.close()`: é o navegador que devolve o foco
 * para onde ele estava antes de abrir. `onClose` vem depois, em qualquer caso.
 */
export function Dialog({ title, onClose, ref, children }: Props) {
  const ownRef = useRef<HTMLDialogElement>(null);
  const dialogRef = ref ?? ownRef;
  const titleId = useId();

  useEffect(() => dialogRef.current?.showModal(), [dialogRef]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      // O próprio <dialog> só recebe o clique quando ele é no fundo escuro.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-1rem)] max-w-lg rounded-lg border border-line bg-raised p-0 text-ink shadow-xl backdrop:bg-black/60"
    >
      <div className="p-5">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
