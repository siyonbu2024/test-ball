# Start Backend (Root)
# Use this script to start the backend from the root directory

# 1. Clean previous builds
Write-Host "Cleaning previous builds..."
Remove-Item -Path "dist" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path "apps/backend/dist" -Recurse -Force -ErrorAction SilentlyContinue

# 2. Build shared library first (crucial for monorepo)
Write-Host "Building shared database library..."
npx nest build database

# 3. Start backend in watch mode
Write-Host "Starting backend..."
npx nest start backend --watch
