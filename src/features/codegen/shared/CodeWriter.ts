import type { GeneratedSourceLocation, NativeTarget } from "@/features/codegen/core/types";

export class CodeWriter {
  private lines: string[] = [];

  line(text = ""): void {
    this.lines.push(text);
  }

  block(text: string): void {
    const split = text.split("\n");
    for (const l of split) {
      this.lines.push(l);
    }
  }

  get currentLine(): number {
    return this.lines.length + 1;
  }

  trackComponent(
    sourceMap: GeneratedSourceLocation[],
    meta: { componentId: string; screenId: string; platform: NativeTarget; filePath: string },
    emit: () => void,
  ): void {
    const startLine = this.currentLine;
    emit();
    const endLine = Math.max(startLine, this.lines.length);
    sourceMap.push({
      componentId: meta.componentId,
      screenId: meta.screenId,
      platform: meta.platform,
      filePath: meta.filePath,
      startLine,
      endLine,
    });
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
