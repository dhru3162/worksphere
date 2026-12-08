import type { ReactNode } from "react";
import { FlagImage } from "./flag-image";
import { flags } from "./flags";

export interface EmojiFlagProps {
  unicode: string;
  className?: string;
}

/** Render supported flags from bundled assets; leave other emoji as Unicode. */
export function EmojiFlag({ unicode, className }: EmojiFlagProps) {
  const flag = flags.get(unicode);
  if (!flag) return <>{unicode}</>;
  return (
    <FlagImage
      key={unicode}
      unicode={unicode}
      src={typeof flag.image === "string" ? flag.image : flag.image.src}
      label={flag.label}
      className={className}
    />
  );
}

/** Preserve text and stored Unicode; replace recognized flag graphemes only. */
export function renderEmojiFlags(text: string): ReactNode {
  const pattern =
    /[\u{1F1E6}-\u{1F1FF}]{2}|\u{1F3F4}[\u{E0061}-\u{E007A}]+\u{E007F}/gu;
  const nodes: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const unicode = match[0];
    if (!flags.has(unicode)) continue;
    nodes.push(text.slice(end, match.index));
    nodes.push(<EmojiFlag key={match.index} unicode={unicode} />);
    end = match.index + unicode.length;
  }
  if (!nodes.length) return text;
  nodes.push(text.slice(end));
  return nodes;
}
