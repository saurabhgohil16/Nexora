import {
  useMemo,
  type CSSProperties,
  type ElementType,
} from "react";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/utils/cn";

export type SlitSplit = "characters" | "words" | "lines";
export type SlitStaggerFrom = "first" | "last" | "center" | "random" | number;

export interface SlitRiseTextProps {
  /** Text to reveal. Use "\n" for explicit line breaks. */
  text: string;
  /** Semantic element rendered as wrapper (e.g. "h1", "h2", "p", "span"). */
  as?: ElementType;
  /** Animate each character, word, or line. */
  splitBy?: SlitSplit;
  /** Seconds between pieces. */
  staggerDuration?: number;
  /** Starting point of stagger wave. */
  staggerFrom?: SlitStaggerFrom;
  /** Slide pieces down from above instead of up from below. */
  reverse?: boolean;
  /** "inView" waits until scrolled into view; "mount" starts immediately. */
  trigger?: "inView" | "mount";
  /** Seconds to wait before the first piece moves. */
  delay?: number;
  className?: string;
  pieceClassName?: string;
}

interface Piece {
  text: string;
  index: number;
}

interface Word {
  pieces: Piece[];
}

function staggerOrder(i: number, total: number, from: SlitStaggerFrom) {
  if (from === "first") return i;
  if (from === "last") return total - 1 - i;
  if (from === "center") return Math.abs(Math.floor(total / 2) - i);
  if (from === "random") {
    const h = Math.sin((i + 1) * 12.9898) * 43758.5453;
    return Math.floor((h - Math.floor(h)) * total);
  }
  return Math.abs(from - i);
}

function splitText(text: string, by: SlitSplit) {
  let index = 0;
  return text.split("\n").map((line) => {
    if (by === "lines") {
      return [{ pieces: [{ text: line, index: index++ }] }] as Word[];
    }
    return line
      .split(" ")
      .filter(Boolean)
      .map<Word>((word) =>
        by === "words"
          ? { pieces: [{ text: word, index: index++ }] }
          : { pieces: Array.from(word).map((ch) => ({ text: ch, index: index++ })) }
      );
  });
}

/**
 * Clipped slit-rise text reveal powered by NEXORA's shared IntersectionObserver
 * pool and pure CSS transforms (zero external motion dependencies).
 * Accessible to screen readers and respects prefers-reduced-motion.
 */
export function SlitRiseText({
  text,
  as: Tag = "p",
  splitBy = "words",
  staggerDuration = 0.065,
  staggerFrom = "first",
  reverse = false,
  trigger = "inView",
  delay = 0,
  className,
  pieceClassName,
}: SlitRiseTextProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLElement>({
    disabled: trigger === "mount",
  });
  const active = trigger === "mount" || isRevealed;

  const lines = useMemo(() => splitText(text, splitBy), [text, splitBy]);
  const total = useMemo(
    () =>
      lines.reduce(
        (n, l) => n + l.reduce((m, w) => m + w.pieces.length, 0),
        0
      ),
    [lines]
  );

  const fromOffset = reverse ? "-110%" : "110%";

  return (
    <Tag ref={ref} className={cn("leading-[1.15]", className)}>
      <span className="sr-only">{text.replace(/\n/g, " ")}</span>
      <span aria-hidden="true" className="block">
        {lines.map((words, li) => (
          <span
            key={li}
            className={cn("block", splitBy === "lines" && "overflow-hidden")}
          >
            {words.map((word, wi) => (
              <span key={wi}>
                <span className="inline-flex whitespace-pre">
                  {word.pieces.map((p) => {
                    const itemDelayMs = Math.round(
                      (delay +
                        staggerOrder(p.index, total, staggerFrom) *
                          staggerDuration) *
                        1000
                    );
                    const pieceStyle = {
                      "--slit-from": fromOffset,
                      "--slit-delay": `${itemDelayMs}ms`,
                    } as CSSProperties;
                    return (
                      <span
                        key={p.index}
                        className="inline-flex overflow-hidden pb-[0.12em] -mb-[0.12em]"
                      >
                        <span
                          style={pieceStyle}
                          className={cn(
                            "nexora-slit-piece",
                            active && "is-active",
                            pieceClassName
                          )}
                        >
                          {p.text}
                        </span>
                      </span>
                    );
                  })}
                </span>
                {wi < words.length - 1 && " "}
              </span>
            ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}

export default SlitRiseText;
