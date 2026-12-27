# LostGit Native Studio — Isolated Android Build Worker Image
# Note: Multi-tenant untrusted builds require ephemeral VM/microVM sandboxing around containers.
FROM eclipse-temurin:17-jdk-jammy

ARG ANDROID_COMPILE_SDK=35
ARG ANDROID_BUILD_TOOLS=35.0.0
ARG GRADLE_VERSION=8.11.1

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl unzip git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Install Gradle 8.11.1
RUN curl -fsSL "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip \
  && unzip -q /tmp/gradle.zip -d /opt \
  && ln -s "/opt/gradle-${GRADLE_VERSION}/bin/gradle" /usr/local/bin/gradle \
  && rm -f /tmp/gradle.zip

# Install Android Command-Line Tools & SDK 35
ENV ANDROID_HOME=/opt/android-sdk
ENV PATH="${PATH}:${ANDROID_HOME}/cmdline-tools/latest/bin:${ANDROID_HOME}/platform-tools"

RUN mkdir -p "${ANDROID_HOME}/cmdline-tools" \
  && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o /tmp/cmdline.zip \
  && unzip -q /tmp/cmdline.zip -d "${ANDROID_HOME}/cmdline-tools" \
  && mv "${ANDROID_HOME}/cmdline-tools/cmdline-tools" "${ANDROID_HOME}/cmdline-tools/latest" \
  && rm -f /tmp/cmdline.zip \
  && yes | sdkmanager --licenses >/dev/null \
  && sdkmanager "platform-tools" "platforms;android-${ANDROID_COMPILE_SDK}" "build-tools;${ANDROID_BUILD_TOOLS}"

# Non-privileged build user
RUN useradd -m -u 10001 builder
USER builder
WORKDIR /workspace

COPY --chown=builder:builder build-android.sh /usr/local/bin/build-android.sh
RUN chmod +x /usr/local/bin/build-android.sh

ENTRYPOINT ["/usr/local/bin/build-android.sh"]
