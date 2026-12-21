"use client";

import Link from "next/link";
import { useAuthMe } from "@/components/navigation/useAuthMe";
import { buildCreateEventLoginHref } from "@/lib/createEventAuth";

/**
 * CTA de création d’événement.
 * Visiteur : inscription. Session active : création directe.
 * @param {{
 *   next?: string;
 *   className?: string;
 *   style?: import("react").CSSProperties;
 *   children: import("react").ReactNode;
 * }} props
 */
export function CreateEventCta({
  next = "/admin",
  className,
  style,
  children,
}) {
  const { ready, isAuthed } = useAuthMe();
  const href = ready && isAuthed ? next : buildCreateEventLoginHref(next);
  return (
    <Link href={href} className={className} style={style}>
      {children}
    </Link>
  );
}
