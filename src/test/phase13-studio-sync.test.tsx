import { act, render, screen } from "@testing-library/react";
import React, { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { StudioShell } from "@/components/studio/studio-shell";
import { VisualBuilder } from "@/components/studio/visual-builder";
import { seedProjects } from "@/data/projects";
import { clearPendingAutosave, useEditorStore } from "@/stores/editor-store";
import { useProjectsStore } from "@/stores/projects-store";

let mockProjectId = "prj_atelier";
let mockPathname = "/studio/prj_atelier/design";

const mockUnsub = vi.fn();
const mockRecordLocalEdit = vi.fn().mockResolvedValue(undefined);
const mockInitProject = vi.fn().mockResolvedValue({
  localProjectId: "prj_atelier",
  remoteProjectId: null,
  accountId: null,
  workspaceId: null,
  lastConfirmedRevision: 0,
  baselineDocument: null,
  localSeq: 0,
  pendingOperationId: null,
  lastSyncedAt: null,
  state: "saved_locally",
  retryCount: 0,
  lastErrorCode: null,
  lastErrorMessage: null,
});

vi.mock("next/navigation", () => ({
  useParams: () => ({ projectId: mockProjectId }),
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: null, session: null, profile: null, loading: false, cloudConfigured: false }),
}));

vi.mock("@/lib/storage/db", () => ({
  saveAutosave: vi.fn().mockResolvedValue(undefined),
  loadAutosave: vi.fn().mockResolvedValue(null),
  clearAutosave: vi.fn().mockResolvedValue(undefined),
  listLocalAssets: vi.fn().mockResolvedValue([]),
  saveLocalAssetFile: vi.fn(),
  deleteLocalAsset: vi.fn(),
}));

vi.mock("@/features/sync/studioSyncClient", () => ({
  studioSyncEngine: {
    subscribe: () => mockUnsub,
    initProject: (...args: unknown[]) => mockInitProject(...args),
    recordLocalEdit: (...args: unknown[]) => mockRecordLocalEdit(...args),
    flushCloudSave: vi.fn(),
    getState: () => null,
  },
  listMigratableLocalProjects: vi.fn().mockResolvedValue([]),
  migrateLocalProjectsToCloud: vi.fn(),
}));

describe("Phase 13.1 — StudioShell Synchronization & StrictMode Stability", () => {
  beforeEach(() => {
    mockProjectId = "prj_atelier";
    mockPathname = "/studio/prj_atelier/design";
    vi.clearAllMocks();
    useProjectsStore.setState({ projects: structuredClone(seedProjects), versions: {} });
    useEditorStore.setState({
      projectId: null,
      app: null,
      activeScreenId: null,
      selectedIds: [],
      past: [],
      future: [],
      revision: 0,
      txBaseApp: null,
      txLabel: null,
      saveStatus: "saved",
    });
  });

  afterEach(() => {
    clearPendingAutosave();
    vi.useRealTimers();
  });

  it("mounts in React StrictMode without Maximum update depth exceeded and without triggering redundant saves on initial hydration", async () => {
    const updateSpy = vi.spyOn(useProjectsStore.getState(), "updateProjectApp");

    const { unmount } = render(
      <StrictMode>
        <StudioShell>
          <div data-testid="canvas-child">Canvas Active</div>
        </StudioShell>
      </StrictMode>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId("canvas-child")).toBeInTheDocument();
    expect(useEditorStore.getState().projectId).toBe("prj_atelier");
    expect(useEditorStore.getState().revision).toBe(0);
    // Initial hydration must never bounce back into updateProjectApp or recordLocalEdit
    expect(updateSpy).not.toHaveBeenCalled();
    expect(mockRecordLocalEdit).not.toHaveBeenCalled();

    // Mutate component in editor -> syncs once, does not re-loop endlessly
    act(() => {
      useEditorStore.getState().addComponent("button", { x: 24, y: 200 });
    });
    expect(mockRecordLocalEdit).toHaveBeenCalledTimes(1);

    // Unmount cleans up sync subscription
    unmount();
    expect(mockUnsub).toHaveBeenCalled();
  });

  it("remains idle with zero repeated writes over an extended timer interval", async () => {
    vi.useFakeTimers();

    render(
      <StudioShell>
        <div>Idle Canvas</div>
      </StudioShell>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    // Clear initial call count checks before idle check
    mockRecordLocalEdit.mockClear();
    const initialUpdatedAt = useProjectsStore.getState().projects[0]!.updatedAt;

    act(() => {
      vi.advanceTimersByTime(65_000);
    });

    expect(mockRecordLocalEdit).not.toHaveBeenCalled();
    expect(useProjectsStore.getState().projects[0]!.updatedAt).toBe(initialUpdatedAt);
  });

  it("switches cleanly between projects without overwriting unrelated project schemas", async () => {
    const { rerender } = render(
      <StudioShell>
        <div>Workspace</div>
      </StudioShell>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(useEditorStore.getState().projectId).toBe("prj_atelier");

    // Edit prj_atelier
    act(() => {
      useEditorStore.getState().addComponent("text", { x: 16, y: 90 });
    });
    const atelierUpdatedCount = useEditorStore.getState().app!.screens[0]!.components.length;

    // Switch to prj_tiffin (second seed project)
    const secondProject = seedProjects[1]!;
    mockProjectId = secondProject.id;
    mockPathname = `/studio/${secondProject.id}/design`;

    rerender(
      <StudioShell>
        <div>Workspace</div>
      </StudioShell>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(useEditorStore.getState().projectId).toBe(secondProject.id);
    expect(useEditorStore.getState().revision).toBe(0);
    expect(useProjectsStore.getState().projects[0]!.app.screens[0]!.components.length).toBe(atelierUpdatedCount);
  });

  it("renders VisualBuilder sidebars with non-pixel-crushed panel sizing and working collapse toggles", async () => {
    const project = seedProjects[0]!;
    useEditorStore.getState().loadProject(project.id, project.app);

    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(<VisualBuilder />));
      await Promise.resolve();
    });

    const leftPanel = container.querySelector('#vb-left-panel');
    const rightPanel = container.querySelector('#vb-right-panel');
    expect(leftPanel).not.toBeNull();
    expect(rightPanel).not.toBeNull();
    expect((leftPanel as HTMLElement).style.flexBasis).not.toBe("20px");
    expect((rightPanel as HTMLElement).style.flexBasis).not.toBe("22px");

    const toggleLeft = screen.getAllByRole("button", { name: /Hide left sidebar/i })[0]!;
    const toggleRight = screen.getAllByRole("button", { name: /Hide right inspector/i })[0]!;
    fireEvent.click(toggleLeft);
    fireEvent.click(toggleRight);
    expect(container.querySelector('#vb-left-panel')).toBeNull();
    expect(container.querySelector('#vb-right-panel')).toBeNull();

    fireEvent.click(screen.getAllByRole("button", { name: /Show left sidebar/i })[0]!);
    fireEvent.click(screen.getAllByRole("button", { name: /Show right inspector/i })[0]!);
    expect(container.querySelector('#vb-left-panel')).not.toBeNull();
    expect(container.querySelector('#vb-right-panel')).not.toBeNull();
  }, 15000);
});
