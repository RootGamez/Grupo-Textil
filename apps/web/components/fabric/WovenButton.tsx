import type { ReactNode } from "react";

export type ButtonVariant = "tejida" | "blanca" | "denim" | "hilo";

interface BaseProps {
  variant?: ButtonVariant;
  mini?: boolean;
  block?: boolean;
  className?: string;
  children: ReactNode;
}

type LinkProps = BaseProps & { href: string; external?: boolean };
type ButtonProps = BaseProps & {
  href?: undefined;
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
};

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  tejida: "btn-tejida relieve",
  blanca: "btn-blanca relieve",
  denim: "btn-denim tx-denim relieve",
  hilo: "btn-hilo",
};

function classes({ variant = "tejida", mini, block, className }: BaseProps): string {
  return ["btn", "cosido", VARIANT_CLASS[variant], mini && "btn-mini", block && "btn-block", className]
    .filter(Boolean)
    .join(" ");
}

/** Botón como etiqueta tejida: link (href) o button. */
export function WovenButton(props: LinkProps | ButtonProps) {
  if (props.href !== undefined) {
    const { href, external, children } = props;
    return (
      <a
        href={href}
        className={classes(props)}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  }
  const { type = "button", onClick, disabled, children } = props;
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes(props)}>
      {children}
    </button>
  );
}
