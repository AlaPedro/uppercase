import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { marksField } from "@/editor/marks";
import {
  currentLineField,
  isSinging,
  showCurrentLine,
} from "@/editor/singing";
import { lineSizesField, setLineSizes } from "@/editor/lineSizes";
import {
  layoutText,
  measureSong,
  textSizeVariables,
} from "@/editor/textLayout";

const STORAGE_KEY = "uppercase:zoom";
const NO_ZOOM = { editing: 1, singing: 1 };

function loadZoom(): typeof NO_ZOOM {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const valid = (zoom: unknown) =>
      typeof zoom === "number" && zoom > 0 ? zoom : 1;
    return { editing: valid(saved?.editing), singing: valid(saved?.singing) };
  } catch {
    return NO_ZOOM;
  }
}

/** Largura disponível para a letra; muda com a janela e com o zoom do navegador. */
function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Tamanho da letra e lugar das anotações, com um zoom para cada modo. */
export function useTextLayout(
  hostRef: RefObject<HTMLElement | null>,
  editor: { view: EditorView; state: EditorState } | null,
) {
  const width = useWidth(hostRef);
  const [zoom, setZoom] = useState(NO_ZOOM);
  const [fontFamily, setFontFamily] = useState("");

  useEffect(() => {
    setZoom(loadZoom());
    // Só mede a letra com a fonte certa já carregada.
    let mounted = true;
    document.fonts.ready.then(() => {
      if (mounted && hostRef.current) {
        setFontFamily(getComputedStyle(hostRef.current).fontFamily);
      }
    });
    return () => {
      mounted = false;
    };
  }, [hostRef]);

  const doc = editor?.state.doc;
  const marks = editor?.state.field(marksField);
  const measures = useMemo(
    () =>
      doc && marks && fontFamily
        ? measureSong(doc, marks, fontFamily)
        : { lineWidths: [], longestNote: 0 },
    [doc, marks, fontFamily],
  );

  const singing = editor !== null && isSinging(editor.state);
  const mode = singing ? "singing" : "editing";
  const modeZoom = zoom[mode];
  const layout = useMemo(
    () => layoutText({ measures, width, zoom: modeZoom, singing }),
    [measures, width, modeZoom, singing],
  );
  const { size, lineSizes, notesColumn } = layout;

  const view = editor?.view;
  useLayoutEffect(() => {
    if (!view) return;
    if (lineSizes.size || view.state.field(lineSizesField).size) {
      view.dispatch({ effects: setLineSizes.of(lineSizes) });
    }
    view.requestMeasure();
    if (view.state.field(currentLineField) > 0) showCurrentLine(view, "auto");
  }, [view, size, lineSizes, notesColumn]);

  const changeZoom = (next: number | null) => {
    if (next === null) return;
    const updated = { ...zoom, [mode]: next };
    setZoom(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  return {
    layout,
    className: layout.notesBeside ? "notes-beside" : "",
    style: {
      ...textSizeVariables(size),
      "--note-size": `${layout.noteSize}px`,
      "--notes-column": `${notesColumn}px`,
    } as CSSProperties,
    zoomIn: layout.zoomIn === null ? null : () => changeZoom(layout.zoomIn),
    zoomOut: layout.zoomOut === null ? null : () => changeZoom(layout.zoomOut),
  };
}
