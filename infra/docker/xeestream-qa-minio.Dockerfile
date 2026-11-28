# syntax=docker/dockerfile:1
# QA only. Use the original upstream binary because the Docker Hub image
# is no longer available to the disposable engine.
FROM debian:bookworm-slim
ADD --chmod=0755 --checksum=sha256:7c5bd8512c6e966455b1d198209358b2d191c77a83ab377c4073281065fb855f https://github.com/minio/minio/releases/download/RELEASE.2025-09-07T16-13-09Z/minio.linux-amd64.RELEASE.2025-09-07T16-13-09Z /usr/local/bin/minio
ENTRYPOINT ["/usr/local/bin/minio"]
