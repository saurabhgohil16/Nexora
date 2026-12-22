from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    auth,
    bi_reports,
    cleaning,
    datasets,
    eda_visualizations,
    health,
    ml,
    notifications,
    onboarding,
    pipelines,
    search,
    users,
    workspace_admin,
    workspaces,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(admin.router)
api_router.include_router(workspace_admin.router)
api_router.include_router(auth.router)
api_router.include_router(workspaces.router)
api_router.include_router(datasets.router)
api_router.include_router(cleaning.router)
api_router.include_router(eda_visualizations.router)
api_router.include_router(pipelines.router)
api_router.include_router(ml.router)
api_router.include_router(bi_reports.router)
api_router.include_router(notifications.router)
api_router.include_router(onboarding.router)
api_router.include_router(search.router)
api_router.include_router(users.router)
