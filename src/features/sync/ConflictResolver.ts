import type { AppSchema } from "@/types";

export interface DocumentDiffSummary {
  screensAdded: string[];
  screensRemoved: string[];
  componentsAdded: string[];
  componentsRemoved: string[];
  componentsModified: string[];
  themeChanged: boolean;
  overridesChanged: boolean;
  summaryLines: string[];
}

export function diffAppSchemas(localDoc: AppSchema, cloudDoc: AppSchema): DocumentDiffSummary {
  const localScreenNames = new Map(localDoc.screens.map((s) => [s.id, s.name]));
  const cloudScreenNames = new Map(cloudDoc.screens.map((s) => [s.id, s.name]));

  const screensAdded = localDoc.screens.filter((s) => !cloudScreenNames.has(s.id)).map((s) => s.name);
  const screensRemoved = cloudDoc.screens.filter((s) => !localScreenNames.has(s.id)).map((s) => s.name);

  const localComponents = new Map(
    localDoc.screens.flatMap((s) => s.components.map((c) => [c.id, c] as const)),
  );
  const cloudComponents = new Map(
    cloudDoc.screens.flatMap((s) => s.components.map((c) => [c.id, c] as const)),
  );

  const componentsAdded: string[] = [];
  const componentsRemoved: string[] = [];
  const componentsModified: string[] = [];
  let overridesChanged = false;

  for (const [id, cmp] of localComponents.entries()) {
    const remote = cloudComponents.get(id);
    if (!remote) {
      componentsAdded.push(cmp.name);
      continue;
    }
    if (JSON.stringify(cmp.props) !== JSON.stringify(remote.props) || cmp.name !== remote.name) {
      componentsModified.push(cmp.name);
    }
    if (JSON.stringify(cmp.overrides) !== JSON.stringify(remote.overrides)) {
      overridesChanged = true;
    }
  }

  for (const [id, cmp] of cloudComponents.entries()) {
    if (!localComponents.has(id)) {
      componentsRemoved.push(cmp.name);
    }
  }

  const themeChanged = JSON.stringify(localDoc.theme) !== JSON.stringify(cloudDoc.theme);

  const summaryLines: string[] = [];
  if (screensAdded.length) summaryLines.push(`Screens added locally: ${screensAdded.join(", ")}`);
  if (screensRemoved.length) summaryLines.push(`Screens present only in cloud: ${screensRemoved.join(", ")}`);
  if (componentsAdded.length) summaryLines.push(`Components added locally: ${componentsAdded.slice(0, 6).join(", ")}`);
  if (componentsRemoved.length) summaryLines.push(`Components missing locally: ${componentsRemoved.slice(0, 6).join(", ")}`);
  if (componentsModified.length) summaryLines.push(`Modified components: ${componentsModified.slice(0, 6).join(", ")}`);
  if (themeChanged) summaryLines.push("Application theme tokens differ");
  if (overridesChanged) summaryLines.push("Android/iOS platform overrides differ");
  if (summaryLines.length === 0) summaryLines.push("Metadata or revision differs with identical visual tree.");

  return {
    screensAdded,
    screensRemoved,
    componentsAdded,
    componentsRemoved,
    componentsModified,
    themeChanged,
    overridesChanged,
    summaryLines,
  };
}

export type ConflictResolutionChoice =
  | "keep_cloud"
  | "save_as_copy"
  | "export_recovery"
  | "overwrite_cloud";
