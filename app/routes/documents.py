
import logging
import os
import uuid

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Depends
)
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.dependencies import get_current_user
from app.models.document import Document
from app.models.user import User
from app.services.s3_service import (
    upload_file,
    download_file,
    delete_file
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/documents",
    tags=["Documents"]
)

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".docx"}
MAX_FILE_SIZE = 5 * 1024 * 1024


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    db = SessionLocal()
    file_key = None

    try:
        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="Filename is required"
            )

        file_extension = os.path.splitext(file.filename)[1].lower()

        if file_extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="File type not allowed"
            )

        content = await file.read()

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Empty files are not allowed"
            )

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="File size exceeds the 5 MB limit"
            )

        file_key = f"{uuid.uuid4()}{file_extension}"

        upload_file(
            file_content=content,
            file_key=file_key,
            content_type=file.content_type
        )

        document = Document(
            filename=os.path.basename(file.filename),
            file_key=file_key,
            content_type=file.content_type,
            file_size=len(content),
            owner_id=current_user.id
        )

        db.add(document)
        db.commit()
        db.refresh(document)

        return {
            "message": "Document uploaded to S3 successfully",
            "document_id": document.id,
            "filename": document.filename,
            "file_key": document.file_key,
            "file_size": document.file_size,
            "owner_id": document.owner_id
        }

    except HTTPException:
        raise

    except Exception:
        db.rollback()

        if file_key:
            try:
                delete_file(file_key)
            except Exception:
                logger.exception(
                    "Failed to clean up S3 file: %s",
                    file_key
                )

        logger.exception(
            "Document upload failed for user_id=%s",
            current_user.id
        )

        raise HTTPException(
            status_code=500,
            detail="Document upload failed"
        )

    finally:
        await file.close()
        db.close()


@router.get("/")
def get_documents(
    current_user: User = Depends(get_current_user)
):
    db = SessionLocal()

    try:
        documents = (
            db.query(Document)
            .filter(Document.owner_id == current_user.id)
            .order_by(Document.id.desc())
            .all()
        )

        return [
            {
                "id": doc.id,
                "filename": doc.filename,
                "file_key": doc.file_key,
                "content_type": doc.content_type,
                "file_size": doc.file_size,
                "owner_id": doc.owner_id,
                "created_at": doc.created_at
            }
            for doc in documents
        ]

    finally:
        db.close()


@router.get("/{document_id}/download")
def download_document(
    document_id: int,
    current_user: User = Depends(get_current_user)
):
    db = SessionLocal()

    try:
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.owner_id == current_user.id
        ).first()

        if not document:
            raise HTTPException(
                status_code=404,
                detail="Document not found"
            )

        try:
            content = download_file(document.file_key)

        except Exception:
            logger.exception(
                "S3 download failed for document_id=%s",
                document_id
            )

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

    finally:
        db.close()


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user)
):
    db = SessionLocal()

    try:
        document = db.query(Document).filter(
            Document.id == document_id,
            Document.owner_id == current_user.id
        ).first()

        if not document:
            raise HTTPException(
                status_code=404,
                detail="Document not found"
            )

        delete_file(document.file_key)

        db.delete(document)
        db.commit()

        return {
            "message": "Document deleted successfully",
            "document_id": document_id
        }

    except HTTPException:
        raise

    except Exception:
        db.rollback()

        logger.exception(
            "Document deletion failed for document_id=%s",
            document_id
        )

        raise HTTPException(
            status_code=500,
            detail="Document deletion failed"
        )

    finally:
        db.close()
