#!/usr/bin/env bash
# Builds the free-software Android APK: com.podverse.fdroid, UnifiedPush, no store billing.
# Signs with the debug keystore from the generated apps/mobile/android project, or with an
# external keystore when all FOSS_ANDROID_KEYSTORE_PATH, FOSS_ANDROID_KEYSTORE_PASSWORD,
# FOSS_ANDROID_KEY_ALIAS, and FOSS_ANDROID_KEY_PASSWORD values are set in the environment.
# Uses no EAS and never commits secrets. Replaces apps/mobile/android with the free-software project.
# Patches expo-notifications to drop Firebase and restores the installed package on exit.
# The dependency scan fails the build when the release APK still contains a forbidden library.
#
# Usage:
#   npm run mobile:fdroid:build
#   npm run mobile:fdroid:build -- --env-file <path> --abi all
#   npm run mobile:fdroid:build -- --no-install

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$MOBILE_DIR/../.." && pwd)"
OUT_DIR="$REPO_ROOT/.artifacts/mobile-fdroid"

ENV_FILE="${HOME}/.config/podverse/mobile-fdroid.env"
ABI="arm64-v8a"
NO_INSTALL=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env-file)
      if [[ $# -lt 2 ]]; then
        echo "Error: --env-file needs a path." >&2
        exit 1
      fi
      ENV_FILE="$2"
      shift 2
      ;;
    --abi)
      if [[ $# -lt 2 ]]; then
        echo "Error: --abi needs a value." >&2
        exit 1
      fi
      ABI="$2"
      shift 2
      ;;
    --no-install)
      NO_INSTALL=1
      shift
      ;;
    *)
      echo "Error: unknown flag: $1" >&2
      exit 1
      ;;
  esac
done

case "$ABI" in
  arm64-v8a | armeabi-v7a | x86_64 | x86)
    ABIS="$ABI"
    ABI_LABEL="$ABI"
    ;;
  all)
    ABIS="armeabi-v7a,arm64-v8a,x86,x86_64"
    ABI_LABEL="universal"
    ;;
  *)
    echo "Error: --abi must be arm64-v8a, armeabi-v7a, x86_64, x86, or all (got '${ABI}')." >&2
    exit 1
    ;;
esac

START_SECONDS="$(date +%s)"
PHASE_MARK="$START_SECONDS"
INSTALL_SECONDS=0
PREBUILD_SECONDS=0
GRADLE_SECONDS=0
CHECKS_SECONDS=0

finish_phase() {
  local now elapsed
  now="$(date +%s)"
  elapsed=$((now - PHASE_MARK))
  PHASE_MARK="$now"
  case "$1" in
    install) INSTALL_SECONDS="$elapsed" ;;
    prebuild) PREBUILD_SECONDS="$elapsed" ;;
    gradle) GRADLE_SECONDS="$elapsed" ;;
    checks) CHECKS_SECONDS="$elapsed" ;;
    *)
      echo "Error: unknown phase '${1}'." >&2
      exit 1
      ;;
  esac
}

check_fail() {
  echo "Error: $1" >&2
  echo "Expected: $2" >&2
  echo "Found: $3" >&2
  exit 1
}

remove_dependency_scan_temps() {
  rm -rf "$GRADLE_DEPS" "$DEX_DIR" "$MANIFEST_FILE"
}

# Sets MANIFEST_HAS_TOKEN=1 when any line of $1 contains $2.
manifest_line_has() {
  local line
  MANIFEST_HAS_TOKEN=0
  while IFS= read -r line; do
    if [[ "$line" == *"$2"* ]]; then
      MANIFEST_HAS_TOKEN=1
      break
    fi
  done <<< "$1"
}

# Sets CLEARTEXT_LINE when a line marks usesCleartextTraffic true (0xffffffff).
manifest_cleartext_true() {
  local line
  CLEARTEXT_LINE=""
  while IFS= read -r line; do
    if [[ "$line" == *android:usesCleartextTraffic* && "$line" == *0xffffffff* ]]; then
      CLEARTEXT_LINE="$line"
      break
    fi
  done <<< "$1"
}

# shellcheck source=../../../scripts/mobile/native-toolchain-env.sh
source "$REPO_ROOT/scripts/mobile/native-toolchain-env.sh"
# shellcheck source=expo-notifications-without-firebase.sh
source "$SCRIPT_DIR/expo-notifications-without-firebase.sh"
if [[ "$(uname -s)" == "Darwin" ]]; then
  strip_nix_toolchain_env
fi
export_android_toolchain_env || exit 1

if ! command -v node &>/dev/null; then
  echo "Error: node not found on PATH. Enter the repo dev shell (direnv) or run via ./scripts/nix/with-env." >&2
  exit 1
fi
if ! command -v npm &>/dev/null; then
  echo "Error: npm not found on PATH. Enter the repo dev shell (direnv) or run via ./scripts/nix/with-env." >&2
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Error: build env file is missing: ${ENV_FILE}" >&2
  echo "The template is apps/mobile/fdroid/build.env.example." >&2
  echo "cp apps/mobile/fdroid/build.env.example ~/.config/podverse/mobile-fdroid.env" >&2
  exit 1
fi

while read -r name; do
  unset "$name"
done < <(compgen -e | grep '^EXPO_PUBLIC_' || true)
unset GOOGLE_SERVICES_INFO_PLIST GOOGLE_SERVICES_JSON MOBILE_ANDROID_FLAVOR

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

export MOBILE_ANDROID_FLAVOR=foss EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush EXPO_PUBLIC_MOBILE_BILLING=unavailable EXPO_NO_DOTENV=1
unset GOOGLE_SERVICES_INFO_PLIST GOOGLE_SERVICES_JSON \
  EXPO_PUBLIC_MOBILE_E2E \
  EXPO_PUBLIC_MOBILE_ADD_BY_RSS_ALLOW_INSECURE_CREDENTIALS \
  EXPO_PUBLIC_MOBILE_PERF \
  EXPO_PUBLIC_MOBILE_PERF_NO_IMAGES

API_URL="${EXPO_PUBLIC_MOBILE_API_BASE_URL:-${EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID:-}}"
if [[ ! "$API_URL" =~ ^https://[^/]+/api/v[0-9]+ ]]; then
  echo "Error: EXPO_PUBLIC_MOBILE_API_BASE_URL or EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID must be https://<host>/api/v<N> (got: '${API_URL}')." >&2
  exit 1
fi

SIGNING_MODE="debug-keystore"
if [[ -n "${FOSS_ANDROID_KEYSTORE_PATH:-}" || -n "${FOSS_ANDROID_KEYSTORE_PASSWORD:-}" \
  || -n "${FOSS_ANDROID_KEY_ALIAS:-}" || -n "${FOSS_ANDROID_KEY_PASSWORD:-}" ]]; then
  if [[ -z "${FOSS_ANDROID_KEYSTORE_PATH:-}" || -z "${FOSS_ANDROID_KEYSTORE_PASSWORD:-}" \
    || -z "${FOSS_ANDROID_KEY_ALIAS:-}" || -z "${FOSS_ANDROID_KEY_PASSWORD:-}" ]]; then
    echo "Error: FOSS_ANDROID_KEYSTORE_PATH, FOSS_ANDROID_KEYSTORE_PASSWORD, FOSS_ANDROID_KEY_ALIAS, and FOSS_ANDROID_KEY_PASSWORD must all be set to sign with an external keystore." >&2
    exit 1
  fi
  if [[ ! -f "$FOSS_ANDROID_KEYSTORE_PATH" ]]; then
    echo "Error: FOSS_ANDROID_KEYSTORE_PATH does not point to a file: ${FOSS_ANDROID_KEYSTORE_PATH}" >&2
    exit 1
  fi
  SIGNING_MODE="external-keystore"
  export FOSS_ANDROID_KEYSTORE_PATH FOSS_ANDROID_KEYSTORE_PASSWORD \
    FOSS_ANDROID_KEY_ALIAS FOSS_ANDROID_KEY_PASSWORD
fi

VERSION_NAME="$(node -p "require('${MOBILE_DIR}/package.json').version")"
VERSION_CODE="$(node -p "require('${MOBILE_DIR}/androidFlavor.js').fossAndroidVersionCode(require('${MOBILE_DIR}/package.json').version)")"
APPLICATION_ID="$(node -p "require('${MOBILE_DIR}/androidFlavor.js').FOSS_ANDROID_APPLICATION_ID")"

if [[ "$NO_INSTALL" -eq 0 ]]; then
  bash "$REPO_ROOT/scripts/mobile/eas-build-pre-install.sh"
  npm ci --prefix "$MOBILE_DIR"
fi
npm --prefix "$MOBILE_DIR" run i18n-compile
finish_phase install

trap restore_expo_notifications EXIT
apply_expo_notifications_without_firebase "$MOBILE_DIR" "$SCRIPT_DIR/patches" || exit 1

CI=1 npm --prefix "$MOBILE_DIR" run prebuild -- --platform android --clean --no-install
finish_phase prebuild

(cd "$MOBILE_DIR/android" && ./gradlew assembleRelease --no-daemon "-PreactNativeArchitectures=$ABIS")
finish_phase gradle

APK="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
if [[ ! -f "$APK" ]]; then
  check_fail "Release APK was not produced." "$APK" "file not found"
fi

if [[ ! -d "$ANDROID_HOME/build-tools" ]]; then
  check_fail "Android build-tools directory is missing." \
    "${ANDROID_HOME}/build-tools/<version> with aapt2 and apksigner" \
    "directory not found"
fi
# Newest version directory. sort -V can place a non-directory name after the version
# directories, so the last directory in that order is the one aapt2 lives in.
BUILD_TOOLS_NAME=""
while IFS= read -r build_tools_entry; do
  if [[ -d "$ANDROID_HOME/build-tools/$build_tools_entry" ]]; then
    BUILD_TOOLS_NAME="$build_tools_entry"
  fi
done < <(ls -1 "$ANDROID_HOME/build-tools" | sort -V)
if [[ -z "$BUILD_TOOLS_NAME" ]]; then
  check_fail "Android build-tools directory is empty." \
    "a version directory containing aapt2 and apksigner" \
    "no directories"
fi
AAPT2="$ANDROID_HOME/build-tools/$BUILD_TOOLS_NAME/aapt2"
APKSIGNER="$ANDROID_HOME/build-tools/$BUILD_TOOLS_NAME/apksigner"
if [[ ! -x "$AAPT2" || ! -x "$APKSIGNER" ]]; then
  check_fail "aapt2 and apksigner must be executable." \
    "executable ${AAPT2} and ${APKSIGNER}" \
    "aapt2=$([[ -x "$AAPT2" ]] && echo executable || echo missing), apksigner=$([[ -x "$APKSIGNER" ]] && echo executable || echo missing)"
fi

if ! BADGING="$("$AAPT2" dump badging "$APK")"; then
  check_fail "aapt2 dump badging failed." \
    "package: name='${APPLICATION_ID}' versionCode='${VERSION_CODE}' versionName='${VERSION_NAME}'" \
    "aapt2 exited non-zero"
fi
BADGING_FIRST="${BADGING%%$'\n'*}"
if [[ "$BADGING_FIRST" != *"package: name='${APPLICATION_ID}'"* \
  || "$BADGING_FIRST" != *"versionCode='${VERSION_CODE}'"* \
  || "$BADGING_FIRST" != *"versionName='${VERSION_NAME}'"* ]]; then
  check_fail "APK identity does not match this build." \
    "package: name='${APPLICATION_ID}' versionCode='${VERSION_CODE}' versionName='${VERSION_NAME}'" \
    "$BADGING_FIRST"
fi

if ! MANIFEST_XML="$("$AAPT2" dump xmltree --file AndroidManifest.xml "$APK")"; then
  check_fail "aapt2 could not read AndroidManifest.xml." \
    "a manifest dump containing android:networkSecurityConfig" \
    "aapt2 exited non-zero"
fi
manifest_line_has "$MANIFEST_XML" "android:networkSecurityConfig"
if [[ "$MANIFEST_HAS_TOKEN" -ne 1 ]]; then
  check_fail "Release manifest has no network security config." \
    "a line containing android:networkSecurityConfig" \
    "no matching line"
fi
manifest_cleartext_true "$MANIFEST_XML"
if [[ -n "$CLEARTEXT_LINE" ]]; then
  check_fail "Release manifest allows cleartext traffic." \
    "no line with android:usesCleartextTraffic and 0xffffffff" \
    "$CLEARTEXT_LINE"
fi
manifest_line_has "$MANIFEST_XML" "com.google.firebase"
if [[ "$MANIFEST_HAS_TOKEN" -eq 1 ]]; then
  check_fail "The release manifest still names a Firebase component. The expo-notifications patch should have removed it." \
    "no com.google.firebase string in the release manifest" \
    "a line containing com.google.firebase"
fi

set +e
CERTS="$("$APKSIGNER" verify --verbose --print-certs "$APK" 2>&1)"
CERTS_STATUS=$?
set -e
if [[ "$CERTS_STATUS" -ne 0 ]]; then
  check_fail "apksigner verify failed." "exit 0" "$CERTS"
fi
if [[ "$SIGNING_MODE" == "external-keystore" ]]; then
  if [[ "$CERTS" != *"Verified using v2 scheme (APK Signature Scheme v2): true"* \
    || "$CERTS" != *"Verified using v3 scheme (APK Signature Scheme v3): true"* \
    || "$CERTS" == *"Verified using v1 scheme (JAR signing): true"* ]]; then
    check_fail "External keystore signing must use APK Signature Scheme v2 and v3 without v1." \
      "Verified using v2 scheme (APK Signature Scheme v2): true; Verified using v3 scheme (APK Signature Scheme v3): true; Verified using v1 scheme (JAR signing): false" \
      "$CERTS"
  fi
fi
SIGNER_SHA256=""
while IFS= read -r line; do
  signer_prefix="Signer #1 certificate SHA-256 digest:"
  if [[ "$line" == "$signer_prefix"* ]]; then
    SIGNER_SHA256="${line#"$signer_prefix"}"
    SIGNER_SHA256="${SIGNER_SHA256#"${SIGNER_SHA256%%[![:space:]]*}"}"
    break
  fi
done <<< "$CERTS"
if [[ -z "$SIGNER_SHA256" ]]; then
  check_fail "apksigner did not print a Signer #1 SHA-256 digest." \
    "Signer #1 certificate SHA-256 digest: <hex>" \
    "$CERTS"
fi
echo "Signer #1 certificate SHA-256 digest: ${SIGNER_SHA256}"

mkdir -p "$OUT_DIR"
PREBUILT_COUNT="$(
  find "$MOBILE_DIR/node_modules" -type d -name local-maven-repo | wc -l | tr -d ' '
)"
GRADLE_DEPS="$(mktemp)"
DEX_DIR="$(mktemp -d)"
MANIFEST_FILE="$(mktemp)"
printf '%s\n' "$MANIFEST_XML" >"$MANIFEST_FILE"

if ! (
  cd "$MOBILE_DIR/android" &&
    ./gradlew :app:dependencies \
      --configuration releaseRuntimeClasspath \
      --no-daemon \
      --console=plain >"$GRADLE_DEPS"
); then
  echo "Error: Gradle releaseRuntimeClasspath exited non-zero." >&2
  tail -n 40 "$GRADLE_DEPS" >&2
  remove_dependency_scan_temps
  exit 1
fi

if ! command -v unzip &>/dev/null; then
  echo "Error: unzip is missing, so classes*.dex cannot be read from the release APK." >&2
  remove_dependency_scan_temps
  exit 1
fi
if ! unzip -q -o "$APK" 'classes*.dex' -d "$DEX_DIR"; then
  echo "Error: unzip could not extract classes*.dex from the release APK." >&2
  remove_dependency_scan_temps
  exit 1
fi

if ! node "$SCRIPT_DIR/scanDependencies.js" \
  --gradle-text "$GRADLE_DEPS" \
  --dex-dir "$DEX_DIR" \
  --manifest-xml "$MANIFEST_FILE" \
  --prebuilt-count "$PREBUILT_COUNT" \
  --json "$OUT_DIR/dependency-scan.json"; then
  remove_dependency_scan_temps
  exit 1
fi
remove_dependency_scan_temps
finish_phase checks

APK_NAME="podverse-fdroid-${VERSION_NAME}-${VERSION_CODE}-${ABI_LABEL}.apk"
mkdir -p "$OUT_DIR"
cp "$APK" "$OUT_DIR/$APK_NAME"
if command -v sha256sum >/dev/null 2>&1; then
  APK_SHA256="$(sha256sum "$OUT_DIR/$APK_NAME" | awk '{ print $1 }')"
else
  APK_SHA256="$(shasum -a 256 "$OUT_DIR/$APK_NAME" | awk '{ print $1 }')"
fi
if [[ -z "$APK_SHA256" ]]; then
  echo "Error: could not compute the APK SHA-256." >&2
  exit 1
fi
APK_BYTES="$(wc -c < "$OUT_DIR/$APK_NAME" | tr -d '[:space:]')"

GIT_COMMIT="$(git -C "$REPO_ROOT" rev-parse HEAD)"
if [[ -n "$(git -C "$REPO_ROOT" status --porcelain)" ]]; then
  GIT_DIRTY=true
else
  GIT_DIRTY=false
fi
HOST="$(uname -sm)"
NODE_VERSION="$(node --version)"
JAVA_VERSION_ALL="$(java -version 2>&1 || true)"
JAVA_VERSION="${JAVA_VERSION_ALL%%$'\n'*}"
if [[ "$NO_INSTALL" -eq 0 ]]; then
  INSTALL_SKIPPED=false
else
  INSTALL_SKIPPED=true
fi
BUILT_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
TOTAL_SECONDS=$(( $(date +%s) - START_SECONDS ))

export FDROID_BUILD_INFO_PATH="$OUT_DIR/build-info.json"
export FDROID_BUILD_APPLICATION_ID="$APPLICATION_ID"
export FDROID_BUILD_VERSION_NAME="$VERSION_NAME"
export FDROID_BUILD_VERSION_CODE="$VERSION_CODE"
export FDROID_BUILD_ABIS="$ABIS"
export FDROID_BUILD_ABI_LABEL="$ABI_LABEL"
export FDROID_BUILD_APK_FILE="$APK_NAME"
export FDROID_BUILD_APK_BYTES="$APK_BYTES"
export FDROID_BUILD_APK_SHA256="$APK_SHA256"
export FDROID_BUILD_SIGNER_SHA256="$SIGNER_SHA256"
export FDROID_BUILD_SIGNING_MODE="$SIGNING_MODE"
export FDROID_BUILD_EXPO_NOTIFICATIONS_PATCH="$EXPO_NOTIFICATIONS_PATCH_FILE"
export FDROID_BUILD_DEPENDENCY_SCAN="$OUT_DIR/dependency-scan.json"
export FDROID_BUILD_GIT_COMMIT="$GIT_COMMIT"
export FDROID_BUILD_GIT_DIRTY="$GIT_DIRTY"
export FDROID_BUILD_HOST="$HOST"
export FDROID_BUILD_NODE_VERSION="$NODE_VERSION"
export FDROID_BUILD_JAVA_VERSION="$JAVA_VERSION"
export FDROID_BUILD_INSTALL_SKIPPED="$INSTALL_SKIPPED"
export FDROID_BUILD_PHASE_INSTALL="$INSTALL_SECONDS"
export FDROID_BUILD_PHASE_PREBUILD="$PREBUILD_SECONDS"
export FDROID_BUILD_PHASE_GRADLE="$GRADLE_SECONDS"
export FDROID_BUILD_PHASE_CHECKS="$CHECKS_SECONDS"
export FDROID_BUILD_TOTAL_SECONDS="$TOTAL_SECONDS"
export FDROID_BUILD_BUILT_AT="$BUILT_AT"

node -e '
const fs = require("fs");
const info = {
  applicationId: process.env.FDROID_BUILD_APPLICATION_ID,
  versionName: process.env.FDROID_BUILD_VERSION_NAME,
  versionCode: Number(process.env.FDROID_BUILD_VERSION_CODE),
  abis: String(process.env.FDROID_BUILD_ABIS).split(","),
  abiLabel: process.env.FDROID_BUILD_ABI_LABEL,
  apkFile: process.env.FDROID_BUILD_APK_FILE,
  apkBytes: Number(process.env.FDROID_BUILD_APK_BYTES),
  apkSha256: process.env.FDROID_BUILD_APK_SHA256,
  signerSha256: process.env.FDROID_BUILD_SIGNER_SHA256,
  signing: process.env.FDROID_BUILD_SIGNING_MODE,
  expoNotificationsPatch: process.env.FDROID_BUILD_EXPO_NOTIFICATIONS_PATCH,
  dependencyScan: JSON.parse(fs.readFileSync(process.env.FDROID_BUILD_DEPENDENCY_SCAN, "utf8")),
  gitCommit: process.env.FDROID_BUILD_GIT_COMMIT,
  gitDirty: process.env.FDROID_BUILD_GIT_DIRTY === "true",
  host: process.env.FDROID_BUILD_HOST,
  nodeVersion: process.env.FDROID_BUILD_NODE_VERSION,
  javaVersion: process.env.FDROID_BUILD_JAVA_VERSION,
  installSkipped: process.env.FDROID_BUILD_INSTALL_SKIPPED === "true",
  phaseSeconds: {
    install: Number(process.env.FDROID_BUILD_PHASE_INSTALL),
    prebuild: Number(process.env.FDROID_BUILD_PHASE_PREBUILD),
    gradle: Number(process.env.FDROID_BUILD_PHASE_GRADLE),
    checks: Number(process.env.FDROID_BUILD_PHASE_CHECKS),
  },
  totalSeconds: Number(process.env.FDROID_BUILD_TOTAL_SECONDS),
  builtAt: process.env.FDROID_BUILD_BUILT_AT,
};
fs.writeFileSync(process.env.FDROID_BUILD_INFO_PATH, JSON.stringify(info, null, 2) + "\n");
'

APK_MB="$(awk -v bytes="$APK_BYTES" 'BEGIN { printf "%.1f", bytes / 1048576 }')"
TOTAL_MINUTES=$((TOTAL_SECONDS / 60))
TOTAL_REMAINDER=$((TOTAL_SECONDS % 60))
echo "APK: ${OUT_DIR}/${APK_NAME}"
echo "Size: ${APK_MB} MB"
echo "Total: ${TOTAL_MINUTES} minutes ${TOTAL_REMAINDER} seconds"
echo "install: ${INSTALL_SECONDS}s"
echo "prebuild: ${PREBUILD_SECONDS}s"
echo "gradle: ${GRADLE_SECONDS}s"
echo "checks: ${CHECKS_SECONDS}s"
echo
echo "apps/mobile/android now holds the free-software project."
echo "Before the next dev Android run: npm run mobile:prebuild -- --clean"
