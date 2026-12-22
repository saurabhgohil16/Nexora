# NEXORA – Smart Search & Intelligent Recommendation System

## 1. Architecture Overview

- **Backend Search Engine ([search_service.py](file:///D:/Coding/Nexora/backend/app/services/search_service.py)):** Deterministic, authorization-safe global search combining exact matching, partial matching, fuzzy typo tolerance (`difflib.SequenceMatcher`), a maintainable synonym dictionary, rule-based natural-language intent detection, and contextual ranking boosts.
- **Database Persistence ([search.py](file:///D:/Coding/Nexora/backend/app/models/search.py)):** `search_history` table storing per-user queries, categories, selected resource references, and timestamps (`user_id` FK `ondelete="CASCADE"`, indexed).
- **Frontend Command Palette ([SmartSearchModal.tsx](file:///D:/Coding/Nexora/frontend/src/components/search/SmartSearchModal.tsx)):** `Ctrl+K` / `Cmd+K` frosted-glass palette with debounced live autocomplete (`220ms`), `AbortController` request cancellation, match highlighting, keyboard navigation (`↑↓`, `Enter`, `Escape`), recent searches, and context-aware recommendations.
- **Dedicated Search Page ([SearchResultsPage.tsx](file:///D:/Coding/Nexora/frontend/src/pages/app/SearchResultsPage.tsx)):** `/app/search?q=...` with resource type filters, counts, relevance vs. recent sorting, and intent/synonym badges.

---

## 2. Searchable Resources

1. **Modules:** All core NEXORA pages and settings views.
2. **Workspaces:** Only workspaces where the authenticated user holds a `WorkspaceMembership`.
3. **Datasets:** Name, filename, format, row/column counts, and **column names** from `schema_json`.
4. **Pipelines:** `PipelineWorkflow` names and descriptions.
5. **Reports:** `GeneratedReport` titles and formats.
6. **ML Models:** `MLModel` names, algorithms, task types, and target columns.
7. **Notifications:** Strictly the current user's own notifications.
8. **Academy Guides & Public Docs:** All module guides across 11 categories.

---

## 3. Natural-Language Search & Ranking

- **Supported Rule-Based Intents (No Arbitrary SQL / No External LLM Required):**
  - `"Find my latest uploaded dataset"` → `latest_datasets`
  - `"Show datasets with missing values"` → `datasets_with_missing` (checks `DataQualityReport.missing_pct > 0` and profiling metadata)
  - `"Which datasets have not been cleaned?"` → `uncleaned_datasets` (datasets without `TransformationOperation` records)
  - `"Show my recent reports"` → `recent_reports`
  - `"Where can I create visualizations?"` / `"How do I build a data pipeline?"` → `module_navigation`
- **Ranking Signals:** Exact title (`+120`) > substring title (`+85`) > description/keyword (`+55`) > token/column match (`+14–24`) > fuzzy match (`ratio >= 0.72`) > synonym expansion (`+8–14`) > active workspace boost (`+12`) > current route context boost (`+6–8`).
- **AI Provider Note:** No external LLM API is configured; deterministic intent detection and synonym expansion provide full offline functionality without fabricated AI claims.

---

## 4. API Endpoints ([search.py](file:///D:/Coding/Nexora/backend/app/api/v1/endpoints/search.py))

- `GET /api/v1/search?q=...&type=...&sort=relevance|recent&workspace_id=...&context_path=...&page=1&page_size=20`
- `GET /api/v1/search/recommendations?workspace_id=...`
- `GET /api/v1/search/history`
- `POST /api/v1/search/history`
- `DELETE /api/v1/search/history`

---

## 5. Permission & Security Guarantees

- All endpoints require `get_current_user`.
- If `workspace_id` is provided, `WorkspaceService.require_member` validates membership (`403` otherwise).
- Search history is strictly isolated per `current_user.id`.
- No arbitrary SQL is ever generated or executed.

---

## 6. Verification Results

- **Backend (`python -m pytest tests/test_smart_search.py -v`):** Verifies exact match, fuzzy typo (`visulization`), synonym (`charts` → `visualization`), natural-language intent (`latest_datasets`), column-name match (`revenue_usd`), search history recording/clearing, recommendations, and cross-workspace/history isolation.
- **Frontend (`npm run typecheck && npm run build`):** Verified after integrating `SmartSearchModal` and `/app/search`.
