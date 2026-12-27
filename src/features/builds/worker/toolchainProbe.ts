import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";
import type { ToolchainAvailabilityReport } from "@/features/builds/types";

const execFileAsync = promisify(execFile);

async function probeBinary(bin: string, args: string[]): Promise<{ ok: boolean; output?: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, { timeout: 5000 });
    const text = `${stdout}\n${stderr}`.trim().split(/\r?\n/)[0];
    return { ok: true, output: text };
  } catch {
    return { ok: false };
  }
}

export async function probeLocalToolchains(): Promise<ToolchainAvailabilityReport> {
  const isMacOs = process.platform === "darwin";
  const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "";
  const androidSdkExists = Boolean(androidHome && existsSync(/*turbopackIgnore: true*/ androidHome));

  const [javaRes, gradleRes, sdkMgrRes, adbRes, dockerRes, swiftRes, xcodeRes] = await Promise.all([
    probeBinary("java", ["-version"]),
    probeBinary("gradle", ["--version"]),
    probeBinary("sdkmanager", ["--version"]),
    probeBinary("adb", ["version"]),
    probeBinary("docker", ["--version"]),
    probeBinary("swift", ["--version"]),
    isMacOs ? probeBinary("xcodebuild", ["-version"]) : Promise.resolve({ ok: false }),
  ]);

  const missingAndroid: string[] = [];
  if (!javaRes.ok) missingAndroid.push("JDK 17+ (`java` on PATH)");
  if (!androidSdkExists) missingAndroid.push("Android SDK directory (`ANDROID_HOME` with platforms & build-tools)");
  if (!gradleRes.ok) missingAndroid.push("Gradle 8.11.1+ (`gradle` on PATH or gradle-wrapper.jar inside project)");

  const canCompileRealApk = javaRes.ok && androidSdkExists && gradleRes.ok;

  const missingIos: string[] = [];
  if (!isMacOs) missingIos.push("macOS runner host (current OS is " + process.platform + ")");
  if (!xcodeRes.ok) missingIos.push("Xcode & `xcodebuild` command-line tools");

  return {
    hostOs: `${process.platform}/${process.arch}`,
    checkedAt: new Date().toISOString(),
    android: {
      javaAvailable: javaRes.ok,
      javaVersion: javaRes.output,
      gradleAvailable: gradleRes.ok,
      androidHomeSet: Boolean(androidHome),
      androidSdkExists,
      sdkManagerAvailable: sdkMgrRes.ok,
      adbAvailable: adbRes.ok,
      dockerAvailable: dockerRes.ok,
      canCompileRealApk,
      missingRequirements: missingAndroid,
    },
    ios: {
      isMacOs,
      xcodebuildAvailable: xcodeRes.ok,
      swiftAvailable: swiftRes.ok,
      canCompileRealIpa: isMacOs && xcodeRes.ok,
      missingRequirements: missingIos,
    },
  };
}
