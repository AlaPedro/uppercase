import type { ComponentProps, ReactNode } from "react";

const LOOKS = {
  primary: "bg-accent-fill text-white hover:bg-accent-fill-hover",
  plain: "text-ink hover:bg-hover",
  danger: "bg-red-700 text-white hover:bg-red-800",
  onBackground: "text-white hover:bg-white/15",
};

type ButtonProps = Omit<ComponentProps<"button">, "children"> & {
  look?: keyof typeof LOOKS;
  icon?: ReactNode;
  /** Sem `children`, `label` vira o nome acessível e a dica do botão. */
  label?: string;
  children?: ReactNode;
};

export function Button({
  look = "plain",
  icon,
  label,
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={children ? undefined : label}
      // O clique não tira o foco (nem o cursor) da letra.
      onMouseDown={(event) => event.preventDefault()}
      className={`inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:pointer-events-none ${
        children ? "px-3" : ""
      } ${LOOKS[look]} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
