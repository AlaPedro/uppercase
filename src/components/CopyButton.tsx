import { Check, Copy, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import { Button } from "./Button";

type Props = Pick<
  ComponentProps<typeof Button>,
  "look" | "label" | "disabled" | "className" | "children"
> & {
  getText: () => string;
  iconClassName?: string;
};

const ICONS = { idle: Copy, copied: Check, failed: TriangleAlert };

/** Copia e avisa no próprio botão se deu certo. Sem `children`, é só ícone. */
export function CopyButton({
  getText,
  iconClassName,
  children,
  ...props
}: Props) {
  const [status, setStatus] = useState<keyof typeof ICONS>("idle");
  const Icon = ICONS[status];

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  const message = { idle: "", copied: "Copiado", failed: "Não copiou" }[status];
  const icon = <Icon size={18} className={message ? "" : iconClassName} />;

  if (children) {
    return (
      <Button {...props} icon={icon} onClick={copy}>
        <span role="status">{message || children}</span>
      </Button>
    );
  }
  return (
    <>
      <Button {...props} icon={icon} onClick={copy} />
      <span role="status" className="sr-only">
        {message}
      </span>
    </>
  );
}
