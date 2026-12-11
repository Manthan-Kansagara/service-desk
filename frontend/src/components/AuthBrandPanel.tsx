import { cx } from "../lib/requestOptions";
import { AmbientStars } from "./AmbientStars";
import { CheckIcon, LifebuoyIcon, ShieldCheckIcon, ZapIcon } from "./icons";

interface Benefit {
  title: string;
  description: string;
  icon: "check" | "zap" | "shield";
}

const BENEFITS: Benefit[] = [
  {
    title: "Everything in one place",
    description: "Keep every conversation and update together.",
    icon: "check",
  },
  {
    title: "Stay in the loop",
    description: "Get clear status updates as work moves forward.",
    icon: "zap",
  },
  {
    title: "Built for peace of mind",
    description: "Your requests are organized, private, and easy to find.",
    icon: "shield",
  },
];

function BenefitIcon({ icon }: { icon: Benefit["icon"] }) {
  if (icon === "check") return <CheckIcon size={18} />;
  if (icon === "zap") return <ZapIcon size={18} />;
  return <ShieldCheckIcon size={18} />;
}

export function AuthBrandPanel({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      className={cx(
        "relative overflow-hidden bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 px-6 py-7 text-white dark:from-[#111936] dark:via-[#1e1b4b] dark:to-[#0f172a] sm:px-10 sm:py-9 lg:flex lg:min-h-dvh lg:w-[40%] lg:shrink-0 lg:flex-col lg:justify-between lg:px-14 lg:py-12",
        compact ? "min-h-44 lg:min-h-dvh" : "min-h-48 lg:min-h-dvh",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-56 -top-40 size-[30rem] rounded-full border border-white/15 bg-white/5"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-48 size-80 rounded-full border border-white/15 bg-white/5"
      />
      <AmbientStars variant="hero" />

      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
            <LifebuoyIcon size={20} strokeWidth={1.75} />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Service Desk</span>
        </div>

        <div className="mt-8 max-w-md lg:mt-20">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-blue-100/80">
            Support, simplified
          </p>
          <p className="max-w-lg text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl">
            Help is closer than you think.
          </p>
          <p className="mt-4 max-w-sm text-[15px] leading-7 text-blue-50/85">
            Track support requests and updates in one place, without losing sight of what matters.
          </p>
        </div>
      </div>

      <div className="relative z-10 mt-10 hidden space-y-5 lg:block">
        {BENEFITS.map((benefit) => (
          <div key={benefit.title} className="flex items-start gap-3.5">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-blue-50 ring-1 ring-white/15">
              <BenefitIcon icon={benefit.icon} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{benefit.title}</p>
              <p className="mt-1 text-[13px] leading-5 text-blue-50/75">{benefit.description}</p>
            </div>
          </div>
        ))}
        <p className="pt-4 text-xs text-blue-100/60">A calmer way to get things moving.</p>
      </div>
    </aside>
  );
}
