#!/usr/bin/env bash
# Sets up reel rendering on Cloud Run, once. Run it from the repo root on a Mac:
#   scripts/setup-cloud-run.sh <project-id>
# It creates the project if needed, deploys workers/reel as a job, gives the
# app the right to start that job and nothing else, and writes the settings
# into .env. It never prints a secret, and running it again is safe.
set -euo pipefail

PROJECT="${1:-}"
# Sydney, so Australian customers' photos are processed in Australia.
REGION="${REGION:-australia-southeast1}"
JOB=reel-worker
RUNTIME_SA=reel-worker-runtime
APP_SA=gen8r-app

[ -n "$PROJECT" ] || { echo "Usage: scripts/setup-cloud-run.sh <project-id>   (lowercase, e.g. gen8r-reels)"; exit 1; }
[ -f .env ] && [ -d workers/reel ] || { echo "Run this from the repo root, next to .env"; exit 1; }
command -v gcloud >/dev/null || { echo "Install gcloud first:  brew update && brew install --cask gcloud-cli"; exit 1; }
gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q . || gcloud auth login

# Replaces one line of .env, keeping the rest.
setting() {
  { grep -v "^$1=" .env || true; echo "$1=$2"; } > .env.next
  mv .env.next .env
  chmod 600 .env
}

echo "==> Project $PROJECT"
gcloud projects describe "$PROJECT" >/dev/null 2>&1 || gcloud projects create "$PROJECT" --name="Gen8r reels"
gcloud config set project "$PROJECT" >/dev/null
if [ "$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)' 2>/dev/null)" != "True" ]; then
  ACCOUNT=$(gcloud billing accounts list --filter=open=true --format='value(name)' | head -1)
  [ -n "$ACCOUNT" ] || { echo "No billing account found. Add one at https://console.cloud.google.com/billing and run this again."; exit 1; }
  gcloud billing projects link "$PROJECT" --billing-account="$ACCOUNT" >/dev/null
fi

echo "==> Turning on Cloud Run, Cloud Build and Artifact Registry"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com iam.googleapis.com

# Newer organisations give Cloud Build no rights by default, so a deploy from
# source fails until its account may build for Cloud Run.
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
BUILDER="serviceAccount:$NUMBER-compute@developer.gserviceaccount.com"
if ! gcloud projects get-iam-policy "$PROJECT" --flatten=bindings --filter="bindings.role=roles/run.builder AND bindings.members=$BUILDER" --format='value(bindings.role)' | grep -q .; then
  echo "==> Letting Cloud Build build for Cloud Run"
  gcloud projects add-iam-policy-binding "$PROJECT" --member="$BUILDER" --role=roles/run.builder --condition=None --quiet >/dev/null
  echo "    Waiting two minutes for that to take effect"
  sleep 120
fi

echo "==> Two service accounts: one the job runs as (no rights), one the app uses (start this job only)"
gcloud iam service-accounts describe "$RUNTIME_SA@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "$RUNTIME_SA" --display-name="Reel worker (no permissions; uses short-lived links)"
gcloud iam service-accounts describe "$APP_SA@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "$APP_SA" --display-name="Gen8r app (starts reel renders)"

echo "==> Building and deploying the worker (a few minutes the first time)"
gcloud run jobs deploy "$JOB" --source workers/reel --region "$REGION" \
  --cpu 2 --memory 2Gi --set-env-vars WORKER_CPUS=2 --tasks 1 --max-retries 0 --task-timeout 15m \
  --service-account "$RUNTIME_SA@$PROJECT.iam.gserviceaccount.com" --quiet
gcloud run jobs add-iam-policy-binding "$JOB" --region "$REGION" --quiet \
  --member "serviceAccount:$APP_SA@$PROJECT.iam.gserviceaccount.com" \
  --role roles/run.jobsExecutorWithOverrides >/dev/null

echo "==> The app's access"
if grep -q '^GOOGLE_SERVICE_ACCOUNT_KEY=' .env; then
  echo "    .env already has a key; keeping it"
else
  KEY=$(mktemp)
  if gcloud iam service-accounts keys create "$KEY" --iam-account "$APP_SA@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1; then
    setting GOOGLE_SERVICE_ACCOUNT_KEY "$(base64 < "$KEY" | tr -d '\n')"
    echo "    Key written to .env"
  else
    echo "    Google would not issue a key (usually an organisation rule). This Mac will use your own sign-in instead."
    gcloud auth application-default login
    gcloud auth application-default set-quota-project "$PROJECT"
  fi
  rm -f "$KEY"
fi
echo "==> Keeping only the two newest builds of the worker"
POLICY=$(mktemp)
cat > "$POLICY" <<'JSON'
[
  {"name": "delete-old-builds", "action": {"type": "Delete"}, "condition": {"tagState": "any"}},
  {"name": "keep-two-newest", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 2}}
]
JSON
gcloud artifacts repositories set-cleanup-policies cloud-run-source-deploy --location "$REGION" --policy "$POLICY" --no-dry-run >/dev/null ||
  echo "    Could not set that rule. Not urgent: old builds only cost storage."
rm -f "$POLICY"

setting REEL_RUNNER cloud_run
setting CLOUD_RUN_JOB "projects/$PROJECT/locations/$REGION/jobs/$JOB"

echo
echo "Done. Restart npm run dev; new reels now render on Cloud Run."
