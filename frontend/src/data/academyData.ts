import { DOC_ARTICLES } from "@/data/docsData";

export type AcademyDifficulty = "Beginner" | "Intermediate" | "Advanced";

export interface AcademyVideoSpec {
  title: string;
  description: string;
  duration: string;
  module: string;
  videoUrl: string | null;
  transcript: string;
}

export interface AcademyVisualGuide {
  caption: string;
  screenshotAssetRequired: string;
  uiCallouts: { label: string; detail: string }[];
  expectedOutcome: string;
}

export interface AcademyTutorial {
  slug: string;
  title: string;
  category: string;
  summary: string;
  difficulty: AcademyDifficulty;
  readingTime: string;
  featured: boolean;
  recentlyAdded: boolean;
  routeToModule: string;
  tourId?: string;
  sections: { heading: string; body: string; bullets?: string[] }[];
  visualGuide: AcademyVisualGuide;
  video: AcademyVideoSpec;
}

const CATEGORY_MAP: Record<string, string> = {
  "getting-started": "Getting Started",
  "account-and-workspaces": "Workspace Management",
  "dataset-upload-and-management": "Dataset Management",
  "data-cleaning-guide": "Data Cleaning",
  "data-quality-guide": "Data Quality",
  "exploratory-data-analysis-guide": "Exploratory Data Analysis",
  "visualization-guide": "Data Visualization",
  "pipeline-builder-guide": "Pipeline Builder",
  "predictive-analytics-guide": "Predictive Analytics",
  "reports-and-exports": "Reports and Exports",
  "troubleshooting-and-faqs": "Account and Settings",
};

const ROUTE_MAP: Record<string, string> = {
  "getting-started": "/app",
  "account-and-workspaces": "/app/settings/workspace",
  "dataset-upload-and-management": "/app/datasets",
  "data-cleaning-guide": "/app/cleaning",
  "data-quality-guide": "/app/quality",
  "exploratory-data-analysis-guide": "/app/eda",
  "visualization-guide": "/app/visualizations",
  "pipeline-builder-guide": "/app/pipelines",
  "predictive-analytics-guide": "/app/ml",
  "reports-and-exports": "/app/reports",
  "troubleshooting-and-faqs": "/app/settings/profile",
};

const TOUR_MAP: Record<string, string> = {
  "getting-started": "app-overview",
  "dataset-upload-and-management": "tour-datasets",
  "data-cleaning-guide": "tour-cleaning",
  "data-quality-guide": "tour-quality",
  "exploratory-data-analysis-guide": "tour-eda",
  "visualization-guide": "tour-visualizations",
  "pipeline-builder-guide": "tour-pipelines",
  "predictive-analytics-guide": "tour-ml",
  "reports-and-exports": "tour-reports",
};

export const ACADEMY_CATEGORIES = [
  "Getting Started",
  "Workspace Management",
  "Dataset Management",
  "Data Cleaning",
  "Data Quality",
  "Exploratory Data Analysis",
  "Data Visualization",
  "Pipeline Builder",
  "Predictive Analytics",
  "Reports and Exports",
  "Account and Settings",
];

const EXTRA_ACCOUNT_TUTORIAL: AcademyTutorial = {
  slug: "account-and-settings-guide",
  title: "Account, Security & Profile Settings",
  category: "Account and Settings",
  summary:
    "Manage your profile photo, password, active refresh sessions, default workspace preferences, and notification controls.",
  difficulty: "Beginner",
  readingTime: "3 min",
  featured: false,
  recentlyAdded: true,
  routeToModule: "/app/settings/profile",
  sections: [
    {
      heading: "Profile & Avatar Management",
      body: "Update your display name, job title, and upload a PNG, JPEG, or WEBP profile photo up to 2 MB under Settings > Profile.",
    },
    {
      heading: "Security & Active Sessions",
      body: "Change your password with current-password verification, review active refresh-token sessions, or sign out across all devices.",
    },
    {
      heading: "Preferences & Notifications",
      body: "Choose your default workspace, startup view, and toggle which in-app notification categories are generated.",
    },
  ],
  visualGuide: {
    caption: "Settings Navigation & Profile Controls",
    screenshotAssetRequired: "docs/assets/academy/settings-profile.png",
    uiCallouts: [
      { label: "Left Settings Menu", detail: "Switch between Profile, Security, Preferences, Notifications, Workspace, and Account." },
      { label: "Avatar Upload", detail: "Validates PNG/JPEG/WEBP magic bytes and stores safely on the backend." },
      { label: "Session Controls", detail: "Revoke individual or all active refresh-token sessions." },
    ],
    expectedOutcome: "Profile updates reflect immediately in the topbar and workspace member lists.",
  },
  video: {
    title: "Managing Your NEXORA Profile & Security",
    description: "Walkthrough of profile editing, avatar upload, password rotation, and notification preferences.",
    duration: "2:15",
    module: "Account and Settings",
    videoUrl: null,
    transcript: "Open Settings from the top-right user menu to update your profile, rotate your password, or configure default workspace preferences.",
  },
};

export const ACADEMY_TUTORIALS: AcademyTutorial[] = [
  ...DOC_ARTICLES.map((doc, index): AcademyTutorial => {
    const category = CATEGORY_MAP[doc.slug] || doc.category;
    const difficulty: AcademyDifficulty =
      index <= 3 ? "Beginner" : index <= 7 ? "Intermediate" : "Advanced";
    return {
      slug: doc.slug,
      title: doc.title,
      category,
      summary: doc.summary,
      difficulty,
      readingTime: `${Math.max(3, doc.sections.length + 1)} min`,
      featured: index < 4,
      recentlyAdded: index >= 7,
      routeToModule: ROUTE_MAP[doc.slug] || "/app",
      tourId: TOUR_MAP[doc.slug],
      sections: doc.sections,
      visualGuide: {
        caption: `${doc.title} — Interface & Workflow Guide`,
        screenshotAssetRequired: `docs/assets/academy/${doc.slug}.png`,
        uiCallouts: doc.sections.slice(0, 3).map((s) => ({
          label: s.heading,
          detail: s.body,
        })),
        expectedOutcome: `You can navigate to ${ROUTE_MAP[doc.slug] || "/app"} and complete the ${category.toLowerCase()} workflow end-to-end.`,
      },
      video: {
        title: `${doc.title} Walkthrough`,
        description: doc.summary,
        duration: index < 4 ? "2:30" : "3:45",
        module: category,
        videoUrl: null,
        transcript: doc.sections.map((s) => `${s.heading}: ${s.body}`).join(" "),
      },
    };
  }),
  EXTRA_ACCOUNT_TUTORIAL,
];
