from app.services.s3_service import (
    upload_file,
    download_file,
    list_files
)

# Sample document
file_content = b"Hello! This is my first S3 document."

file_key = "test-document.txt"

# Upload
upload_file(
    file_content=file_content,
    file_key=file_key,
    content_type="text/plain"
)

print("File uploaded successfully!")

# List files
files = list_files()

print("\nFiles in S3:")
for file in files:
    print(file["Key"])

# Download
downloaded_content = download_file(file_key)

print("\nDownloaded content:")
print(downloaded_content.decode("utf-8"))

print("\nS3 test completed successfully!")