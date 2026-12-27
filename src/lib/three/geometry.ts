import * as THREE from "three";

/** Creates a centered 2D rounded rectangle Shape for ExtrudeGeometry and ShapeGeometry. */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  return shape;
}

/** Builds an extruded beveled chassis geometry centered around the Z origin. */
export function createChassisGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  curveSegments: number,
): THREE.ExtrudeGeometry {
  const bevel = 0.008;
  const shape = createRoundedRectShape(width - bevel * 2, height - bevel * 2, cornerRadius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(2, Math.floor(curveSegments / 4)),
    curveSegments,
  });
  geom.center();
  return geom;
}

/** Builds normalized UV rounded-screen plane geometry so CanvasTextures map cleanly 0..1. */
export function createRoundedScreenGeometry(
  width: number,
  height: number,
  cornerRadius: number,
  curveSegments: number,
): THREE.ShapeGeometry {
  const shape = createRoundedRectShape(width, height, cornerRadius);
  const geom = new THREE.ShapeGeometry(shape, curveSegments);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv.setXY(i, (x + width / 2) / width, (y + height / 2) / height);
    }
    uv.needsUpdate = true;
  }
  return geom;
}
