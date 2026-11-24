"use client";

import Link from "next/link";
import { type ComponentProps, type MouseEvent } from "react";
import { useAuthNavigation } from "./auth-navigation";

export interface AuthRouteLinkProps extends Omit<
  ComponentProps<typeof Link>,
  "href"
> {
  href: string;
}

export function AuthRouteLink({ href, onClick, ...props }: AuthRouteLinkProps) {
  const navigation = useAuthNavigation();
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      !navigation ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (event.currentTarget.target && event.currentTarget.target !== "_self") ||
      event.currentTarget.hasAttribute("download")
    )
      return;
    event.preventDefault();
    navigation.navigate(href);
  };
  return <Link href={href} onClick={handleClick} {...props} />;
}
