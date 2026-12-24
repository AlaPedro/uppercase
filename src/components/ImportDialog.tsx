import { useEffect, useId, useRef, useState } from "react";
import type { Song } from "@/lib/song";
import { Button } from "./Button";

type Props = {
  onImport: (song: Song) => void;
  onClose: () => void;
};

async function importSong(url: string): Promise<Song> {
  const response = await fetch("/api/import-cifraclub", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data) {
    throw new Error(
      data?.error ?? "Não deu para importar agora. Tente de novo em instantes.",
    );
  }
  return data;
}

export function ImportDialog({ onImport, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputId = useId();
  const errorId = useId();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => dialogRef.current?.showModal(), []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!url.trim()) {
      setError("Cole o link da música para importar.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const song = await importSong(url.trim());
      // Fechou enquanto carregava: não mexe na letra que está na folha.
      if (dialogRef.current?.open) onImport(song);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={`${inputId}-title`}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-raised p-5 text-ink shadow-xl backdrop:bg-black/60"
    >
      <form onSubmit={handleSubmit}>
        <h2 id={`${inputId}-title`} className="text-lg font-semibold">
          Importar do Cifra Club
        </h2>
        <p className="mt-1 text-sm text-muted">
          A letra e as cifras entram no lugar da música atual. Se o link não
          funcionar, copie a cifra no site e cole direto na folha.
        </p>
        <label htmlFor={inputId} className="mt-4 block text-sm font-medium">
          Link da música
        </label>
        <input
          id={inputId}
          type="text"
          inputMode="url"
          autoFocus
          autoComplete="off"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setError("");
          }}
          placeholder="https://www.cifraclub.com.br/…"
          aria-invalid={error !== ""}
          aria-describedby={errorId}
          className="mt-1 h-11 w-full rounded border border-line bg-sheet px-3 text-base outline-none placeholder:text-muted focus:border-accent"
        />
        <p id={errorId} role="alert" className="mt-2 text-sm text-danger empty:hidden">
          {error}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => dialogRef.current?.close()}>Cancelar</Button>
          <Button type="submit" look="primary" aria-disabled={busy}>
            {busy ? "Importando…" : "Importar"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
