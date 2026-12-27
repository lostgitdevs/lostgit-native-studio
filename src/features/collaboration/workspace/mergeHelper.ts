import { performThreeWayMerge } from "@/features/collaboration/workspace/TeamWorkspaceServices";
import type { DesignBranchRecord } from "@/features/collaboration/types";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

export { performThreeWayMerge };

export function createBranchSafePlaceholder(
  projectId: string,
  name: string,
  baseApp: AppSchema,
  createdBy: string,
): DesignBranchRecord {
  const now = new Date().toISOString();
  return {
    id: uid("br"),
    projectId,
    name: name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-"),
    description: "Design variation branch",
    parentBranchId: "main",
    baseRevision: 1,
    baseSnapshot: structuredClone(baseApp),
    headSnapshot: structuredClone(baseApp),
    status: "active",
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}
