# NEXORA – Guided Onboarding, Interactive Product Tour & Academy System

**Scope:** First-Time Welcome Experience, Interactive Spotlight Product Tours, Contextual Help, Real-Activity Getting Started Checklist, NEXORA Academy, Visual Guides, Video Player & Backend Progress Persistence.

---

## 1. Architecture Overview

- **Backend Persistence (`OnboardingProgress`):** Stored per authenticated user (`user_id` unique FK `ondelete="CASCADE"`) in `onboarding_progress`.
- **Real Activity Checklist:** Evaluated dynamically in [onboarding_service.py](file:///D:/Coding/Nexora/backend/app/services/onboarding_service.py) from actual PostgreSQL records (`WorkspaceMembership`, `Dataset`, `DataQualityReport`, `TransformationOperation`, `WorkspaceActivity` with `action_type="eda_viewed"`, `SavedVisualization`, `PipelineWorkflow`, `MLModel`, `GeneratedReport`). Visiting a page never marks a checklist step complete.
- **Frontend State ([OnboardingContext.tsx](file:///D:/Coding/Nexora/frontend/src/context/OnboardingContext.tsx)):** Synchronizes `GET /api/v1/onboarding`, `PATCH /api/v1/onboarding/progress`, and `POST /api/v1/onboarding/reset-tours` via TanStack Query.

---

## 2. Database Changes & API Endpoints

### Model: `onboarding_progress` ([onboarding.py](file:///D:/Coding/Nexora/backend/app/models/onboarding.py))
- `welcome_completed` (`Boolean`, default `False`)
- `welcome_skipped` (`Boolean`, default `False`)
- `completed_tours` (`JSON`, list of tour IDs)
- `tour_progress` (`JSON`, `{ tourId: stepIndex }`)
- `checklist_dismissed` (`Boolean`, default `False`)
- `last_academy_slug` (`String(120)`, nullable)
- `last_updated_at` (`DateTime(timezone=True)`)

### Endpoints ([onboarding.py](file:///D:/Coding/Nexora/backend/app/api/v1/endpoints/onboarding.py))
- `GET /api/v1/onboarding?workspace_id=...` — Returns persisted user progress + real computed 9-step checklist.
- `PATCH /api/v1/onboarding/progress` — Updates welcome state, completed tour IDs, step progress, checklist dismissal, or last Academy slug for `current_user`.
- `POST /api/v1/onboarding/reset-tours` — Clears `completed_tours` and `tour_progress` for tour replay while keeping `welcome_completed`.

---

## 3. Interactive Product Tours ([tourDefinitions.ts](file:///D:/Coding/Nexora/frontend/src/data/tourDefinitions.ts), [ProductTourOverlay.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/ProductTourOverlay.tsx))

- **Spotlight & Popover Engine:** Highlights `[data-tour="..."]` elements, auto-scrolls smoothly, supports `ArrowRight`/`ArrowLeft`/`Escape` keyboard controls, shows `Step X of Y`, and cleans up all event listeners on close.
- **Tour Categories:**
  - `app-overview` (7 steps: Sidebar, Workspace Selector, Search, Notifications, Help, Profile, Dashboard KPIs)
  - `data-workflow` (8 steps: Datasets → Quality → Cleaning → EDA → Visualizations → Pipelines → Predictive ML → Reports)
  - Module-specific tours: `tour-datasets`, `tour-cleaning`, `tour-quality`, `tour-eda`, `tour-visualizations`, `tour-pipelines`, `tour-ml`, `tour-reports`, `tour-academy`.

---

## 4. Contextual Help, Checklist & NEXORA Academy

- **Welcome Modal ([WelcomeOnboardingModal.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/WelcomeOnboardingModal.tsx)):** Shown automatically only when `welcome_completed === false && welcome_skipped === false`.
- **Getting Started Checklist ([GettingStartedChecklist.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/GettingStartedChecklist.tsx)):** Rendered on `/app` (`WorkspaceHomePage`), collapsible and hideable/reopenable.
- **Contextual Help ([ContextualHelp.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/ContextualHelp.tsx)):** Compact `?` popover integrated on Datasets, Cleaning Studio, Quality Engine, EDA Explorer, Visualization Studio, Pipeline Builder, Predictive ML, and Reports Center.
- **NEXORA Academy (`/app/academy`, `/app/academy/:slug`, [AcademyPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/app/AcademyPage.tsx)):** Covers 11 categories, search + category filters, difficulty & reading time, prev/next & related guides, [VisualGuideCard.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/VisualGuideCard.tsx), and [VideoTutorialPlayer.tsx](file:///D:/Coding/Nexora/frontend/src/components/onboarding/VideoTutorialPlayer.tsx).
- **Topbar Help (`?`) Menu ([AuthenticatedLayout.tsx](file:///D:/Coding/Nexora/frontend/src/layouts/AuthenticatedLayout.tsx)):** Launch Application Tour, Data Workflow Tour, Tour This Page, Open NEXORA Academy, Getting Started Guide, Public Docs, or Replay All Tours.

---

## 5. Missing Media Assets (Documented Honestly)

- **Video Assets:** `VideoTutorialPlayer` is ready for HTML5 `<video controls>` playback when `videoUrl` is supplied; currently `videoUrl: null` displays a `"Video Tutorial Coming Soon"` fallback with full transcript support.
- **Screenshot Assets:** `VisualGuideCard` displays labeled UI callouts and specifies the target path (`docs/assets/academy/<slug>.png`) for future captured screenshots.

---

## 6. Testing Results

- **Backend (`python -m pytest tests/test_onboarding_academy.py -v`):** `2 passed` (`test_new_user_onboarding_and_returning_persistence`, `test_onboarding_checklist_tracks_real_actions_and_isolation`).
- **Frontend (`npm run typecheck && npm run build`):** Verified after all integrations.
