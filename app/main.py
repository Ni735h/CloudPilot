
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text, inspect

from app.database import engine, Base

from app.models.document import Document
from app.models.user import User

from app.routes.documents import router as documents_router
from app.routes.auth import router as auth_router
from app.routes.admin import router as admin_router


app = FastAPI(
    title="CloudVault API",
    description="AWS-powered Document Management System",
    version="2.3.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers.
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(admin_router)


@app.on_event("startup")
def create_tables_and_upgrade_schema():

    # Create tables that do not already exist.
    Base.metadata.create_all(bind=engine)

    with engine.begin() as connection:

        inspector = inspect(connection)

        # Add role column to existing users table.
        user_columns = {
            column["name"]
            for column in inspector.get_columns("users")
        }

        if "role" not in user_columns:
            connection.execute(
                text(
                    """
                    ALTER TABLE users
                    ADD COLUMN role VARCHAR(20)
                    NOT NULL DEFAULT 'user'
                    """
                )
            )

        # Add owner_id to existing documents table.
        document_columns = {
            column["name"]
            for column in inspector.get_columns("documents")
        }

        if "owner_id" not in document_columns:
            connection.execute(
                text(
                    """
                    ALTER TABLE documents
                    ADD COLUMN owner_id INTEGER
                    REFERENCES users(id)
                    """
                )
            )

        # Create document ownership index.
        connection.execute(
            text(
                """
                CREATE INDEX IF NOT EXISTS
                ix_documents_owner_id
                ON documents (owner_id)
                """
            )
        )


@app.get("/")
def home():
    return {
        "message": "Welcome to CloudVault",
        "status": "Running"
    }


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected"
        }

    except Exception:
        return {
            "status": "unhealthy",
            "database": "connection failed"
        }
