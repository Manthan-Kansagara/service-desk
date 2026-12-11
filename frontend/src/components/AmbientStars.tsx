import type { CSSProperties } from "react";

import { cx } from "../lib/requestOptions";

type StarVariant = "hero" | "sidebar" | "card";

interface StarSpec {
  top: string;
  left: string;
  size: number;
  duration: string;
  delay: string;
  kind: "twinkle" | "drift";
  bright?: boolean;
}

const HERO_STARS: StarSpec[] = [
  { top: "8%", left: "14%", size: 2, duration: "4.2s", delay: "0s", kind: "twinkle" },
  {
    top: "12%",
    left: "78%",
    size: 8,
    duration: "6.5s",
    delay: "0.8s",
    kind: "drift",
    bright: true,
  },
  { top: "20%", left: "42%", size: 2, duration: "3.8s", delay: "1.4s", kind: "twinkle" },
  { top: "28%", left: "86%", size: 2.5, duration: "7.2s", delay: "0.3s", kind: "drift" },
  {
    top: "36%",
    left: "18%",
    size: 8,
    duration: "5.4s",
    delay: "2.1s",
    kind: "twinkle",
    bright: true,
  },
  { top: "44%", left: "64%", size: 2, duration: "6.8s", delay: "1.1s", kind: "drift" },
  { top: "53%", left: "8%", size: 2.5, duration: "4.6s", delay: "0.5s", kind: "twinkle" },
  {
    top: "61%",
    left: "74%",
    size: 9,
    duration: "7.8s",
    delay: "1.9s",
    kind: "drift",
    bright: true,
  },
  { top: "70%", left: "31%", size: 2, duration: "5.1s", delay: "2.6s", kind: "twinkle" },
  { top: "78%", left: "90%", size: 2.5, duration: "6.4s", delay: "0.9s", kind: "drift" },
  {
    top: "85%",
    left: "52%",
    size: 8,
    duration: "4.8s",
    delay: "1.7s",
    kind: "twinkle",
    bright: true,
  },
  { top: "91%", left: "22%", size: 2, duration: "7.5s", delay: "0.2s", kind: "drift" },
];

const SIDEBAR_STARS: StarSpec[] = [
  { top: "10%", left: "16%", size: 2.5, duration: "4.8s", delay: "0.2s", kind: "twinkle" },
  {
    top: "17%",
    left: "82%",
    size: 8,
    duration: "7.4s",
    delay: "1.3s",
    kind: "drift",
    bright: true,
  },
  { top: "32%", left: "74%", size: 2.5, duration: "5.6s", delay: "0.7s", kind: "twinkle" },
  { top: "50%", left: "12%", size: 3, duration: "6.9s", delay: "1.8s", kind: "drift" },
  {
    top: "66%",
    left: "84%",
    size: 8,
    duration: "4.4s",
    delay: "2.2s",
    kind: "twinkle",
    bright: true,
  },
  { top: "78%", left: "34%", size: 2.5, duration: "7.8s", delay: "0.5s", kind: "drift" },
  { top: "87%", left: "76%", size: 3, duration: "5.2s", delay: "1.5s", kind: "twinkle" },
  {
    top: "92%",
    left: "22%",
    size: 8,
    duration: "6.6s",
    delay: "2.5s",
    kind: "drift",
    bright: true,
  },
];

const CARD_STARS: StarSpec[] = [
  { top: "14%", left: "89%", size: 2.5, duration: "4.5s", delay: "0.3s", kind: "twinkle" },
  {
    top: "22%",
    left: "77%",
    size: 8,
    duration: "6.8s",
    delay: "1.1s",
    kind: "drift",
    bright: true,
  },
  { top: "48%", left: "93%", size: 2.5, duration: "5.2s", delay: "2s", kind: "twinkle" },
  { top: "72%", left: "84%", size: 2.5, duration: "7.1s", delay: "0.7s", kind: "drift" },
  {
    top: "82%",
    left: "91%",
    size: 7,
    duration: "4.1s",
    delay: "1.6s",
    kind: "twinkle",
    bright: true,
  },
];

const STARS_BY_VARIANT: Record<StarVariant, StarSpec[]> = {
  hero: HERO_STARS,
  sidebar: SIDEBAR_STARS,
  card: CARD_STARS,
};

function DaylightSkyLayer({ variant }: { variant: StarVariant }) {
  if (variant === "hero") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block overflow-hidden select-none dark:hidden"
      >
        <div className="ambient-sky-float absolute -right-12 -top-12 size-56 rounded-full bg-amber-200/35 blur-2xl" />
        <div className="ambient-sky-float absolute right-8 top-10 size-24 rounded-full bg-amber-100/30 ring-1 ring-amber-100/40" />
        <div className="ambient-sky-float absolute -left-10 bottom-16 h-20 w-56 rounded-full bg-white/15 blur-xl" />
        <div className="ambient-sky-float absolute right-10 bottom-10 h-14 w-40 rounded-full bg-sky-100/20 blur-lg" />
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block overflow-hidden select-none dark:hidden"
      >
        <div className="ambient-sky-float absolute -right-10 -top-10 size-36 rounded-full bg-amber-200/45 blur-2xl" />
        <div className="ambient-sky-float absolute -left-8 bottom-8 size-36 rounded-full bg-sky-200/45 blur-2xl" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block overflow-hidden select-none dark:hidden"
    >
      <div className="absolute -right-8 -top-8 size-28 rounded-full bg-gradient-to-br from-amber-200/35 via-sky-200/25 to-transparent blur-xl" />
    </div>
  );
}

export function AmbientStars({
  variant = "card",
  className,
}: {
  variant?: StarVariant;
  className?: string;
}) {
  const stars = STARS_BY_VARIANT[variant];

  return (
    <>
      <DaylightSkyLayer variant={variant} />
      <div
        aria-hidden="true"
        className={cx(
          "pointer-events-none absolute inset-0 hidden overflow-hidden select-none dark:block",
          className,
        )}
      >
        {stars.map((star, index) => {
          const style = {
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            "--star-duration": star.duration,
            "--star-delay": star.delay,
          } as CSSProperties;

          if (star.bright) {
            return (
              <svg
                key={index}
                viewBox="0 0 12 12"
                fill="currentColor"
                style={style}
                className={cx(
                  "absolute text-sky-200/85 drop-shadow-[0_0_6px_rgba(186,230,253,0.8)]",
                  star.kind === "drift" ? "ambient-star-drift" : "ambient-star-twinkle",
                )}
              >
                <path d="M6 0 7.4 4.6 12 6 7.4 7.4 6 12 4.6 7.4 0 6 4.6 4.6Z" />
              </svg>
            );
          }

          return (
            <span
              key={index}
              style={style}
              className={cx(
                "absolute rounded-full bg-indigo-200/75 shadow-[0_0_6px_rgba(165,180,252,0.55)]",
                star.kind === "drift" ? "ambient-star-drift" : "ambient-star-twinkle",
              )}
            />
          );
        })}
      </div>
    </>
  );
}
