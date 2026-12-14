import type { AnchorHTMLAttributes, ReactNode } from "react";
import { navigate } from "./router";

export default function Link({ href, children, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode; prefetch?: boolean }) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { prefetch, ...anchor } = rest as typeof rest & { prefetch?: boolean };
  return (
    <a
      href={"#"}
      data-href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        navigate(href);
      }}
      {...anchor}
    >
      {children}
    </a>
  );
}
