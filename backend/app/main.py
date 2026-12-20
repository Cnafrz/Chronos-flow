from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from sqlalchemy import inspect, text

from .core.config import get_settings
from .core.database import Base, engine
from .routers import ai, auth, data, partner, subscriptions


def _ensure_sqlite_migrations():
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    cols = {col["name"] for col in inspector.get_columns("users")}
    with engine.begin() as conn:
        if "username" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(32)"))
        conn.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS ux_users_username_lower ON users (lower(username))")
        )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_migrations()
    yield


DEFAULT_JWT_SECRET = "change-me-in-production-super-secret-key"


def create_app() -> FastAPI:
    settings = get_settings()
    if settings.ENVIRONMENT != "test" and (
        not settings.JWT_SECRET or settings.JWT_SECRET == DEFAULT_JWT_SECRET
    ):
        raise RuntimeError(
            "Refusing to start with default JWT_SECRET. Set a random JWT_SECRET in backend/.env."
        )

    docs_url = "/docs" if settings.ENABLE_DOCS else None
    redoc_url = "/redoc" if settings.ENABLE_DOCS else None
    openapi_url = "/openapi.json" if settings.ENABLE_DOCS else None

    app = FastAPI(
        title=settings.APP_NAME,
        version="2.2.0",
        lifespan=lifespan,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception):
        detail = str(exc) if settings.ENVIRONMENT == "development" else "Internal server error"
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": detail},
        )

    @app.get("/health")
    def health():
        return {"status": "ok", "service": "chronosflow-api"}

    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(data.router, prefix=api_prefix)
    app.include_router(partner.router, prefix=api_prefix)
    app.include_router(ai.router, prefix=api_prefix)
    app.include_router(subscriptions.router, prefix=api_prefix)

    return app


app = create_app()
