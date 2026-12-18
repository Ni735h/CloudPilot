
import os

import boto3
from botocore.client import Config
from dotenv import load_dotenv

load_dotenv()

BUCKET_NAME = os.getenv(
    "S3_BUCKET_NAME",
    "cloudpilot-documents"
)

S3_ENDPOINT_URL = os.getenv(
    "S3_ENDPOINT_URL",
    "http://127.0.0.1:5000"
)

s3_client = boto3.client(
    "s3",
    endpoint_url=S3_ENDPOINT_URL,
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID", "testing"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY", "testing"),
    region_name=os.getenv("AWS_REGION", "us-east-1"),
    config=Config(signature_version="s3v4")
)


def create_bucket():
    existing_buckets = s3_client.list_buckets()["Buckets"]

    for bucket in existing_buckets:
        if bucket["Name"] == BUCKET_NAME:
            return "Bucket already exists"

    s3_client.create_bucket(Bucket=BUCKET_NAME)
    return "S3 bucket created successfully"


def upload_file(file_content: bytes, file_key: str, content_type: str):
    s3_client.put_object(
        Bucket=BUCKET_NAME,
        Key=file_key,
        Body=file_content,
        ContentType=content_type or "application/octet-stream"
    )

    return file_key


def download_file(file_key: str):
    response = s3_client.get_object(
        Bucket=BUCKET_NAME,
        Key=file_key
    )

    return response["Body"].read()


def delete_file(file_key: str):
    s3_client.delete_object(
        Bucket=BUCKET_NAME,
        Key=file_key
    )

    return True


def list_files():
    response = s3_client.list_objects_v2(
        Bucket=BUCKET_NAME
    )

    return response.get("Contents", [])
