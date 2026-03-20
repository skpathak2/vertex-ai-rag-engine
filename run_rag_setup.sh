#!/bin/bash

# Setup Environment PATH for Node and GCloud
export PATH="/Users/homedir/.nvm/versions/node/v24.14.0/bin:/Users/homedir/Downloads/google-cloud-sdk/bin:$PATH"

# Setup Extension Settings
export PROJECT_ID="pso-chi-training"
export LOCATION="us-central1"
export ENABLE_DISRUPTIVE_ACTIONS="true"

# Workspace directory
WORKSPACE_DIR="/Users/homedir/Documents/GoogleWorks/rag_engine_extension"

cd "$WORKSPACE_DIR" || exit 1

echo "=== Step 1: Building Extension ==="
npm run build
BUILD_STATUS=$?
echo "Build Status: $BUILD_STATUS"

if [ $BUILD_STATUS -ne 0 ]; then
  echo "Build failed. Exiting."
  exit 1
fi

echo "=== Step 2: Linking Extension ==="
# Link the extension from the current directory
# gemini extensions link .
# We use full path to gemini
/usr/local/bin/gemini extensions link .

echo "=== Step 3: Validating Extension ==="
/usr/local/bin/gemini extensions validate .

echo "=== Step 4: Listing Extensions ==="
/usr/local/bin/gemini extensions list

echo "=== Setup Complete ==="
