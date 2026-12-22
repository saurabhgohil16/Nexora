import { DriftParticleField } from "@/components/effects/DriftParticleField";
import { BackgroundRippleEffect } from "@/components/ui/background-ripple-effect";
import { PulseMetricStats } from "@/components/ui/PulseMetricStats";
import { LandingLayout } from "@/layouts/LandingLayout";
import { CapabilitiesSection } from "@/sections/landing/CapabilitiesSection";
import { ComparisonPricingSection } from "@/sections/landing/ComparisonPricingSection";
import { EcosystemFeaturesSection } from "@/sections/landing/EcosystemFeaturesSection";
import { FaqCtaSection } from "@/sections/landing/FaqCtaSection";
import { HeroSection } from "@/sections/landing/HeroSection";
import { QualitySpotlightSection } from "@/sections/landing/QualitySpotlightSection";
import { StudioShowcaseSection } from "@/sections/landing/StudioShowcaseSection";
import { WorkflowsSection } from "@/sections/landing/WorkflowsSection";

const LANDING_PARTICLE_COLORS = [
  "#10B981",
  "#34D399",
  "#5EEAD4",
  "#22D3EE",
  "#6EE7B7",
  "#99F6E4",
];

export function LandingPage() {
  return (
    <LandingLayout>
      {/* Hero section: Background Ripple Effect ONLY (strictly behind content) */}
      <div className="relative isolate overflow-hidden">
        <BackgroundRippleEffect rows={12} cols={30} cellSize={56} />
        <div className="pointer-events-none relative z-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_[role=button]]:pointer-events-auto">
          <HeroSection />
        </div>
      </div>

      {/* Lower landing sections: Drift Particle Field ONLY (separated from ripple) */}
      <DriftParticleField
        fixedCanvas={false}
        opacity={0.5}
        count={130}
        speed={0.85}
        size={1.65}
        repel={1}
        colors={LANDING_PARTICLE_COLORS}
      >
        <PulseMetricStats
          title="Built for end-to-end data engineering"
          subtitle="Everything from raw dataset ingestion to automated quality checks, visual DAGs, and predictive models inside one workspace."
        />
        <WorkflowsSection />
        <CapabilitiesSection />
        <StudioShowcaseSection />
        <QualitySpotlightSection />
        <EcosystemFeaturesSection />
        <ComparisonPricingSection />
        <FaqCtaSection />
      </DriftParticleField>
    </LandingLayout>
  );
}
