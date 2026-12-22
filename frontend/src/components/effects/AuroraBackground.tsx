import { cn } from "@/utils/cn";

export interface AuroraBackgroundProps {
  /** Four blob colours, from back to front. */
  colors?: [string, string, string, string];
  /** Overall opacity multiplier so text stays crisp over dark surfaces. */
  opacity?: number;
  className?: string;
}

/**
 * Soft, GPU-friendly CSS Aurora Background tuned to NEXORA's dark obsidian
 * and emerald/teal/cyan theme.
 */
export function AuroraBackground({
  colors = ["#065f46", "#0d9488", "#0c4a6e", "#10b981"],
  opacity = 0.34,
  className,
}: AuroraBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 -z-[2] overflow-hidden",
        className
      )}
    >
      <style>{`
        @keyframes nx-ab-a { 0%,100% { transform: translate(0,0) scale(1) } 50% { transform: translate(12%,8%) scale(1.15) } }
        @keyframes nx-ab-b { 0%,100% { transform: translate(0,0) scale(1.1) } 50% { transform: translate(-14%,6%) scale(.95) } }
        @keyframes nx-ab-c { 0%,100% { transform: translate(0,0) } 50% { transform: translate(8%,-12%) } }
        .nx-ab-blob {
          position: absolute;
          border-radius: 9999px;
          filter: blur(90px);
          mix-blend-mode: screen;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .nx-ab-blob { animation: none !important; will-change: auto; }
        }
      `}</style>
      <div className="absolute inset-0" style={{ opacity }}>
        <div
          className="nx-ab-blob left-[-10%] top-[-20%] size-[55%]"
          style={{
            background: colors[0],
            animation: "nx-ab-a 16s ease-in-out infinite",
          }}
        />
        <div
          className="nx-ab-blob right-[-10%] top-[-10%] size-[50%]"
          style={{
            background: colors[1],
            animation: "nx-ab-b 19s ease-in-out infinite",
          }}
        />
        <div
          className="nx-ab-blob bottom-[-25%] left-[20%] size-[55%]"
          style={{
            background: colors[2],
            animation: "nx-ab-c 21s ease-in-out infinite",
          }}
        />
        <div
          className="nx-ab-blob bottom-[-20%] right-[5%] size-[40%]"
          style={{
            background: colors[3],
            animation: "nx-ab-a 24s ease-in-out infinite reverse",
          }}
        />
      </div>
      <div className="absolute inset-0 bg-[#070b14]/35 [mask-image:radial-gradient(ellipse_at_center,transparent,black_85%)]" />
    </div>
  );
}

export default AuroraBackground;
