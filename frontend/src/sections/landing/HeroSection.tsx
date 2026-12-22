import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SlitRiseText } from "@/components/ui/SlitRiseText";

export function HeroSection() {
  return (
    <section className="relative pt-28 pb-20 sm:pt-36 sm:pb-24">
      <div className="relative z-10 mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        <ScrollReveal variant="heading">
          <SlitRiseText
            as="h1"
            text={"Transform Raw Data into\nActionable Intelligence."}
            splitBy="words"
            staggerDuration={0.05}
            trigger="mount"
            className="nx-display mx-auto max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[56px]"
          />
        </ScrollReveal>

        <ScrollReveal delay={100}>
          <SlitRiseText
            as="p"
            text="NEXORA helps teams upload datasets, clean data, assess data quality, perform exploratory analysis, build processing pipelines, create interactive visualizations, and develop predictive machine learning models."
            splitBy="words"
            staggerDuration={0.018}
            delay={0.2}
            trigger="mount"
            className="mx-auto mt-6 max-w-2xl text-sm leading-[1.45] font-normal text-slate-300 sm:text-base"
          />
        </ScrollReveal>

        <ScrollReveal delay={180}>
          <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <ExpandableAuthTrigger
              layoutId="hero-get-started-screen"
              defaultMode="sign-up"
              triggerRadius="9999px"
            >
              <ArrowFillButton btnText="Get started" to="/register" />
            </ExpandableAuthTrigger>
            <a
              href="#workflows"
              className="inline-flex h-11 w-full items-center justify-center rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm leading-[1.4] font-medium text-slate-100 backdrop-blur-md transition-colors hover:border-emerald-400/50 hover:bg-white/[0.1] hover:text-white sm:w-auto"
            >
              Explore platform
            </a>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
