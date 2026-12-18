
from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_admin_user
from app.models.user import User
from app.models.document import Document
from app.services.s3_service import download_file, delete_file


router = APIRouter(
    prefix="/admin",
    tags=["Admin Management"]
)


class UpdateRoleRequest(BaseModel):
    role: Literal["admin", "user"]


class UpdateStatusRequest(BaseModel):
    is_active: bool


def user_to_dict(user: User):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at
    }


def document_to_dict(document: Document, owner: User | None):
    return {
        "id": document.id,
        "filename": document.filename,
        "file_key": document.file_key,
        "content_type": document.content_type,
        "file_size": document.file_size,
        "owner_id": document.owner_id,
        "owner_name": owner.full_name if owner else "Unknown",
        "owner_email": owner.email if owner else None,
        "created_at": document.created_at
    }


# --------------------------------
# USER MANAGEMENT
# --------------------------------

@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    users = db.query(User).order_by(User.id.desc()).all()

    return {
        "total": len(users),
        "users": [user_to_dict(user) for user in users]
    }


@router.get("/users/{user_id}")
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user_to_dict(user)


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    data: UpdateRoleRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.id == admin.id and data.role != "admin":
        raise HTTPException(
            status_code=400,
            detail="You cannot remove your own admin role"
        )

    user.role = data.role

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update user role"
        )

    return {
        "message": "User role updated successfully",
        "user": user_to_dict(user)
    }


@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    data: UpdateStatusRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.id == admin.id and not data.is_active:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own account"
        )

    user.is_active = data.is_active

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to update user status"
        )

    return {
        "message": "User status updated successfully",
        "user": user_to_dict(user)
    }


# --------------------------------
# USERS' DOCUMENTS
# --------------------------------

@router.get("/documents")
def get_users_documents(
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    results = (
        db.query(Document, User)
        .join(User, Document.owner_id == User.id)
        .filter(
            User.role == "user",
            User.id != admin.id
        )
        .order_by(Document.created_at.desc())
        .all()
    )

    return {
        "total": len(results),
        "documents": [
            document_to_dict(document, owner)
            for document, owner in results
        ]
    }


@router.get("/documents/{document_id}/download")
def download_user_document(
    document_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    result = (
        db.query(Document, User)
        .join(User, Document.owner_id == User.id)
        .filter(
            Document.id == document_id,
            User.role == "user",
            User.id != admin.id
        )
        .first()
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="User document not found"
        )

    document, owner = result

    try:
        content = download_file(document.file_key)
    except Exception:
        raise HTTPException(
            status_code=404,
            detail="Document not found in S3"
        )

    return Response(
        content=content,
        media_type=document.content_type or "application/octet-stream",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{document.filename}"'
            )
        }
    )


@router.delete("/documents/{document_id}")
def delete_user_document(
    document_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    result = (
        db.query(Document, User)
        .join(User, Document.owner_id == User.id)
        .filter(
            Document.id == document_id,
            User.role == "user",
            User.id != admin.id
        )
        .first()
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="User document not found"
        )

    document, owner = result

    try:
        delete_file(document.file_key)
        db.delete(document)
        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to delete user document"
        )

    return {
        "message": "User document deleted successfully",
        "document_id": document_id
    }
