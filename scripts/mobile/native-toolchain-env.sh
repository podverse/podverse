# Sourced by scripts/mobile/run-expo-macos.sh, scripts/mobile/ensure-devices.sh,
# apps/mobile/fdroid/build.sh, and apps/mobile/fdroid/install.sh. Defines functions
# only. Sourcing this file changes nothing. Functions return 1 after printing an
# error to stderr. Do not execute this file.

# xcodebuild (and Gradle's native steps) must use Xcode's clang, not the Nix clang wrapper. direnv/Nix
# sets NIX_CC/NIX_CFLAGS_COMPILE/DEVELOPER_DIR/SDKROOT and puts Nix tools on PATH, so xcodebuild feeds
# Apple-only flags (e.g. -index-store-path) to the wrong clang and fails. The Nix shell also exports the
# stdenv toolchain vars (CC=clang, CXX=clang++, LD, AR, …); xcodebuild honors those, resolves the bare
# name off PATH, and then cannot pair libclang.dylib with the configured compiler, which silently
# disables explicit module builds and breaks Swift targets that import their own C headers via
# -import-underlying-module. Unset those plus NIX_* + DEVELOPER_DIR + SDKROOT first.
strip_nix_toolchain_env() {
  # Strip Nix/direnv pollution before xcode-select/xcrun (they honor DEVELOPER_DIR/SDKROOT).
  unset DEVELOPER_DIR SDKROOT
  unset CC CXX CPP LD LDPLUSPLUS AR AS NM RANLIB STRIP SIZE STRINGS OBJCOPY OBJDUMP READELF
  unset CFLAGS CXXFLAGS CPPFLAGS LDFLAGS MACOSX_DEPLOYMENT_TARGET SOURCE_DATE_EPOCH
  while IFS='=' read -r var _; do
    case "$var" in
      NIX_* | __NIX_* | DETERMINISTIC_BUILD) unset "$var" ;;
    esac
  done < <(env)
}

# Android: SDK + JDK for Gradle. Prefer an existing JAVA_HOME; otherwise use Android Studio's
# bundled JBR (JetBrains Runtime). macOS /usr/bin/java is only a stub without a system JDK.
export_android_toolchain_env() {
  local jbr
  if [[ -z "${ANDROID_HOME:-}" ]]; then
    if [[ -d "$HOME/Library/Android/sdk" ]]; then
      export ANDROID_HOME="$HOME/Library/Android/sdk"
    elif [[ -d "$HOME/Android/Sdk" ]]; then
      export ANDROID_HOME="$HOME/Android/Sdk"
    fi
  fi
  if [[ -z "${ANDROID_HOME:-}" || ! -d "$ANDROID_HOME" ]]; then
    echo "Error: Android SDK not found. Install Android Studio and set ANDROID_HOME (default: ~/Library/Android/sdk)." >&2
    return 1
  fi
  export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"

  if [[ -z "${JAVA_HOME:-}" || ! -x "${JAVA_HOME}/bin/java" ]]; then
    for jbr in \
      "/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
      "/Applications/Android Studio Preview.app/Contents/jbr/Contents/Home"
    do
      if [[ -x "$jbr/bin/java" ]]; then
        export JAVA_HOME="$jbr"
        break
      fi
    done
  fi
  if [[ -z "${JAVA_HOME:-}" || ! -x "${JAVA_HOME}/bin/java" ]]; then
    echo "Error: no JDK found for Gradle. Install Android Studio (bundled JBR) or set JAVA_HOME to JDK 17+." >&2
    return 1
  fi

  export PATH="$JAVA_HOME/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
}
