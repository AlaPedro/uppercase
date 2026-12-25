import { useRef, useState } from "react";
import {
  songLabel,
  songsToText,
  toUppercaseLyric,
  type Song,
} from "@/lib/song";
import { listSongs } from "@/lib/songStore";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { Dialog } from "./Dialog";

type Props = {
  currentId: string;
  onOpen: (song: Song) => void;
  onClear: () => void;
  onClose: () => void;
};

const formatDate = (time: number) =>
  new Date(time).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const countSongs = (count: number) =>
  count === 1 ? "1 música" : `${count} músicas`;

/** Histórico: abrir, copiar uma ou todas, e limpar para a próxima sessão. */
export function SongsDialog({ currentId, onOpen, onClear, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [songs] = useState(listSongs);
  const [confirming, setConfirming] = useState(false);
  const close = () => dialogRef.current?.close();

  const copyAll = (
    <CopyButton
      className="border border-line"
      // Na ordem em que foram feitas.
      getText={() => songsToText([...songs].reverse())}
    >
      Copiar todas
    </CopyButton>
  );

  if (confirming) {
    return (
      <Dialog
        ref={dialogRef}
        title={`Apagar ${countSongs(songs.length)}?`}
        onClose={onClose}
      >
        <p className="mt-2 text-sm text-muted">
          Letras, cifras e anotações saem deste navegador e não dá para
          desfazer. Se ainda precisar delas, copie antes.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <span className="mr-auto">{copyAll}</span>
          {/* Com `key` própria ele é um botão novo, e só assim recebe o foco. */}
          <Button key="cancel" autoFocus onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
          <Button
            look="danger"
            onClick={() => {
              onClear();
              close();
            }}
          >
            Apagar {countSongs(songs.length)}
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog ref={dialogRef} title="Músicas" onClose={onClose}>
      {songs.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Nenhuma música guardada ainda. Tudo que você escrever na folha aparece
          aqui sozinho.
        </p>
      ) : (
        <ul className="-mx-2 mt-3 max-h-[60vh] divide-y divide-line overflow-y-auto">
          {songs.map((song) => {
            const isCurrent = song.id === currentId;
            return (
              <li key={song.id} className="flex items-center gap-1 py-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!isCurrent) onOpen(song);
                    close();
                  }}
                  aria-current={isCurrent}
                  className="min-w-0 flex-1 rounded-md px-2 py-2 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                >
                  <span className="block truncate font-medium">
                    {songLabel(song)}
                  </span>
                  <span className="block text-xs text-muted">
                    {formatDate(song.createdAt)}
                    {isCurrent && (
                      <span className="text-accent"> · aberta agora</span>
                    )}
                  </span>
                </button>
                <CopyButton
                  label={`Copiar a letra de ${songLabel(song)}`}
                  disabled={!song.text.trim()}
                  getText={() => toUppercaseLyric(song.text)}
                />
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {songs.length > 0 && (
          <>
            {copyAll}
            <Button className="!text-danger" onClick={() => setConfirming(true)}>
              Limpar tudo
            </Button>
          </>
        )}
        <Button className="ml-auto" onClick={close}>
          Fechar
        </Button>
      </div>
    </Dialog>
  );
}
