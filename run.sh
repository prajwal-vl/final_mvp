#!/bin/bash
# Athene AI — Quick Start
# Run: chmod +x run.sh && ./run.sh

set -euo pipefail

echo "============================================"
echo "  Athene AI — Zero-Copy Federated Query Engine"
echo "============================================"
echo ""

# Check for Docker
if ! command -v docker &> /dev/null; then
    echo "ERROR: Docker is not installed. Please install Docker Desktop:"
    echo "  https://www.docker.com/products/docker-desktop/"
    exit 1
fi

# Check for Docker Compose
if ! docker compose version &> /dev/null; then
    echo "ERROR: Docker Compose is not available."
    exit 1
fi

echo "[1/3] Building services..."
docker compose build

echo ""
echo "[2/3] Starting services..."
docker compose up -d

echo ""
echo "[3/3] Waiting for backend to be ready..."
sleep 3

echo ""
echo "============================================"
echo "  Athene AI is running!"
echo ""
echo "  Frontend UI:  http://localhost:8080"
echo "  Backend API:  http://localhost:8000"
echo "  Health Check: http://localhost:8000/health"
echo ""
echo "  To generate a test JWT:"
echo "    cd scripts && python generate_jwt.py"
echo ""
echo "  To stop:"
echo "    docker compose down"
echo "============================================"
