import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import { GradientGlowFaq } from "@/components/ui/gradient-glow-faq";

const faqs = [
  {
    question: "What file formats does NEXORA support?",
    answer:
      "NEXORA supports CSV, XLSX, and XLS uploads with file size, magic-byte, and schema validation, plus paginated spreadsheet previews and immutable dataset versioning.",
  },
  {
    question: "How does the Data Quality Engine work?",
    answer:
      "Every dataset is evaluated across five reproducible dimensions—completeness, uniqueness, validity, consistency, and data type correctness—with column-level metrics and recommendations.",
  },
  {
    question: "How does the Visual Pipeline Builder execute workflows?",
    answer:
      "You can connect 8 validated node types (Dataset Input, Validation, Missing Value Handling, Duplicate Removal, Column Transformation, Row Filtering, Aggregation, and Output) in a DAG without writing unsafe arbitrary code.",
  },
  {
    question: "Does NEXORA include predictive machine learning capabilities?",
    answer:
      "Yes. NEXORA includes leak-free Scikit-learn regression (Linear, Decision Tree, Random Forest) and classification (Logistic Regression, Decision Tree, Random Forest) with evaluation metrics and prediction forms.",
  },
];

export function FaqCtaSection() {
  return (
    <section id="faq" className="py-10 sm:py-14">
      <GradientGlowFaq
        eyebrow="FAQ"
        title="Got questions? We have answers."
        description="Everything teams ask before moving their analytics and data engineering workflows into NEXORA."
        items={faqs}
        defaultOpen={0}
        contact={{
          title: "Still have questions?",
          text: "Explore step-by-step guides for ingestion, cleaning, quality scoring, pipelines, and ML.",
          label: "Read docs",
          href: "/docs",
        }}
        className="py-0"
      />

      {/* Final CTA */}
      <div className="mx-auto mt-16 max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Ready to transform your data?
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Start building clean pipelines, interactive BI, and predictive
            models with NEXORA.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ExpandableAuthTrigger
              layoutId="faq-get-started-screen"
              defaultMode="sign-up"
              triggerRadius="9999px"
            >
              <ArrowFillButton btnText="Get Started" to="/register" />
            </ExpandableAuthTrigger>
            <a
              href="#workflows"
              className="inline-flex w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/[0.12] sm:w-auto"
            >
              Explore Platform
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
