import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AppLayout } from "@/layouts/AppLayout";
import { AuthenticatedLayout } from "@/layouts/AuthenticatedLayout";
import { ProtectedRoute, PublicOnlyRoute } from "@/routes/ProtectedRoute";

const LandingPage = lazy(() =>
  import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const PricingPage = lazy(() =>
  import("@/pages/public/PricingPage").then((m) => ({ default: m.PricingPage }))
);
const AboutPage = lazy(() =>
  import("@/pages/public/AboutPage").then((m) => ({ default: m.AboutPage }))
);
const DocsPage = lazy(() =>
  import("@/pages/public/DocsPage").then((m) => ({ default: m.DocsPage }))
);
const LegalPage = lazy(() =>
  import("@/pages/public/LegalPage").then((m) => ({ default: m.LegalPage }))
);
const NotFoundPage = lazy(() =>
  import("@/pages/public/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  }))
);
const HomePage = lazy(() =>
  import("@/pages/HomePage").then((m) => ({ default: m.HomePage }))
);

const ResetPasswordPage = lazy(() =>
  import("@/pages/auth/ResetPasswordPage").then((m) => ({
    default: m.ResetPasswordPage,
  }))
);

const WorkspaceHomePage = lazy(() =>
  import("@/pages/app/WorkspaceHomePage").then((m) => ({
    default: m.WorkspaceHomePage,
  }))
);
const DatasetsPage = lazy(() =>
  import("@/pages/app/DatasetsPage").then((m) => ({ default: m.DatasetsPage }))
);
const DatasetDetailPage = lazy(() =>
  import("@/pages/app/DatasetDetailPage").then((m) => ({
    default: m.DatasetDetailPage,
  }))
);
const CleaningStudioPage = lazy(() =>
  import("@/pages/app/CleaningStudioPage").then((m) => ({
    default: m.CleaningStudioPage,
  }))
);
const QualityDashboardPage = lazy(() =>
  import("@/pages/app/QualityDashboardPage").then((m) => ({
    default: m.QualityDashboardPage,
  }))
);
const EdaPage = lazy(() =>
  import("@/pages/app/EdaPage").then((m) => ({ default: m.EdaPage }))
);
const VisualizationStudioPage = lazy(() =>
  import("@/pages/app/VisualizationStudioPage").then((m) => ({
    default: m.VisualizationStudioPage,
  }))
);
const PipelineBuilderPage = lazy(() =>
  import("@/pages/app/PipelineBuilderPage").then((m) => ({
    default: m.PipelineBuilderPage,
  }))
);
const PredictiveAnalyticsPage = lazy(() =>
  import("@/pages/app/PredictiveAnalyticsPage").then((m) => ({
    default: m.PredictiveAnalyticsPage,
  }))
);
const ReportsPage = lazy(() =>
  import("@/pages/app/ReportsPage").then((m) => ({ default: m.ReportsPage }))
);
const NotificationsPage = lazy(() =>
  import("@/pages/app/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  }))
);
const AcademyPage = lazy(() =>
  import("@/pages/app/AcademyPage").then((m) => ({
    default: m.AcademyPage,
  }))
);
const SearchResultsPage = lazy(() =>
  import("@/pages/app/SearchResultsPage").then((m) => ({
    default: m.SearchResultsPage,
  }))
);

const SettingsLayout = lazy(() =>
  import("@/pages/app/settings/SettingsLayout").then((m) => ({
    default: m.SettingsLayout,
  }))
);
const ProfileSettingsPage = lazy(() =>
  import("@/pages/app/settings/ProfileSettingsPage").then((m) => ({
    default: m.ProfileSettingsPage,
  }))
);
const SecuritySettingsPage = lazy(() =>
  import("@/pages/app/settings/SecuritySettingsPage").then((m) => ({
    default: m.SecuritySettingsPage,
  }))
);
const PreferencesSettingsPage = lazy(() =>
  import("@/pages/app/settings/PreferencesSettingsPage").then((m) => ({
    default: m.PreferencesSettingsPage,
  }))
);
const NotificationSettingsPage = lazy(() =>
  import("@/pages/app/settings/NotificationSettingsPage").then((m) => ({
    default: m.NotificationSettingsPage,
  }))
);
const WorkspaceSettingsPage = lazy(() =>
  import("@/pages/app/settings/WorkspaceSettingsPage").then((m) => ({
    default: m.WorkspaceSettingsPage,
  }))
);
const AccountManagementPage = lazy(() =>
  import("@/pages/app/settings/AccountManagementPage").then((m) => ({
    default: m.AccountManagementPage,
  }))
);

const AdminLayout = lazy(() =>
  import("@/layouts/AdminLayout").then((m) => ({
    default: m.AdminLayout,
  }))
);
const WorkspaceAdminLayout = lazy(() =>
  import("@/layouts/WorkspaceAdminLayout").then((m) => ({
    default: m.WorkspaceAdminLayout,
  }))
);

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      let attempts = 0;
      const tryScroll = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        if (attempts++ < 15) {
          window.setTimeout(tryScroll, 80);
        }
      };
      tryScroll();
      return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [pathname, hash]);

  return null;
}

export function AppRoutes() {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={null}>
      <Routes>
        {/* Public Landing & Expansion Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/docs/:slug" element={<DocsPage />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route
          path="/status"
          element={
            <AppLayout>
              <HomePage />
            </AppLayout>
          }
        />

        {/* Redirect standalone auth pages to the landing page (Expandable Screen) */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/register" element={<Navigate to="/" replace />} />
          <Route path="/forgot-password" element={<Navigate to="/" replace />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Protected Authenticated Workspace Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AuthenticatedLayout />}>
            <Route index element={<WorkspaceHomePage />} />
            <Route path="datasets" element={<DatasetsPage />} />
            <Route path="datasets/:datasetId" element={<DatasetDetailPage />} />
            <Route path="cleaning" element={<CleaningStudioPage />} />
            <Route path="quality" element={<QualityDashboardPage />} />
            <Route path="eda" element={<EdaPage />} />
            <Route
              path="visualizations"
              element={<VisualizationStudioPage />}
            />
            <Route path="pipelines" element={<PipelineBuilderPage />} />
            <Route path="ml" element={<PredictiveAnalyticsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="academy" element={<AcademyPage />} />
            <Route path="academy/:slug" element={<AcademyPage />} />
            <Route path="search" element={<SearchResultsPage />} />
            <Route
              path="profile"
              element={<Navigate to="/app/settings/profile" replace />}
            />
            <Route path="settings" element={<SettingsLayout />}>
              <Route index element={<Navigate to="profile" replace />} />
              <Route path="profile" element={<ProfileSettingsPage />} />
              <Route path="security" element={<SecuritySettingsPage />} />
              <Route path="preferences" element={<PreferencesSettingsPage />} />
              <Route
                path="notifications"
                element={<NotificationSettingsPage />}
              />
              <Route path="workspace" element={<WorkspaceSettingsPage />} />
              <Route path="account" element={<AccountManagementPage />} />
            </Route>
          </Route>
        </Route>

        {/* Unified Login: redirect legacy separate login paths to landing page */}
        <Route path="/admin/login" element={<Navigate to="/" replace />} />
        <Route path="/super-admin/login" element={<Navigate to="/" replace />} />

        {/* Dedicated Role-Separated Dashboards */}
        <Route path="/admin/*" element={<WorkspaceAdminLayout />} />
        <Route path="/super-admin/*" element={<AdminLayout />} />

        {/* 404 Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </>
  );
}
