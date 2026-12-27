#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

function check(bin, args) {
  try {
    const out = execFileSync(bin, args, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    return { ok: true, out: out.split(/\r?\n/)[0] };
  } catch {
    return { ok: false };
  }
}

const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "";
const report = {
  os: `${process.platform}/${process.arch}`,
  java: check("java", ["-version"]),
  gradle: check("gradle", ["--version"]),
  androidHome,
  androidSdkExists: Boolean(androidHome && existsSync(androidHome)),
  docker: check("docker", ["--version"]),
  swift: check("swift", ["--version"]),
  xcodebuild: process.platform === "darwin" ? check("xcodebuild", ["-version"]) : { ok: false },
};

console.log(JSON.stringify(report, null, 2));
