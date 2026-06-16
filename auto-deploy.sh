#!/bin/bash
# Auto-detect changes, commit, and push to trigger CI/CD deployment
# Usage: ./auto-deploy.sh [optional commit message]

set -e

cd "$(dirname "$0")"

# Check for changes
if git diff --quiet && git diff --cached --quiet && [ -z "$(git ls-files --others --exclude-standard)" ]; then
  echo "✅ No changes detected. Server is up to date."
  exit 0
fi

echo "🔍 Changes detected:"
git status --short

# Stage all changes
git add -A

# Generate commit message
if [ -n "$1" ]; then
  MSG="$1"
else
  CHANGED=$(git diff --cached --stat | tail -1)
  MSG="chore: auto-deploy — $CHANGED"
fi

# Commit and push
git commit -m "$MSG"
git push origin main

echo ""
echo "🚀 Pushed to GitHub! CI/CD pipeline will deploy to server in ~60 seconds."
echo "   Track: https://github.com/syamraju/dpcms-admin-portal/actions"
