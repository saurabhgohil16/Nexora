declare module "three" {
  export class Color {
    constructor(color?: number | string);
  }
  export class FogExp2 {
    constructor(color: number | string, density?: number);
  }
  export class Scene {
    background: Color | null;
    fog: FogExp2 | null;
    add(object: unknown): void;
  }
  export class PerspectiveCamera {
    aspect: number;
    position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void };
    constructor(fov?: number, aspect?: number, near?: number, far?: number);
    lookAt(x: number, y: number, z: number): void;
    updateProjectionMatrix(): void;
  }
  export class WebGLRenderer {
    domElement: HTMLCanvasElement;
    constructor(params?: { antialias?: boolean; powerPreference?: string });
    setPixelRatio(value: number): void;
    setSize(width: number, height: number): void;
    render(scene: Scene, camera: PerspectiveCamera): void;
    dispose(): void;
  }
  export class AmbientLight {
    constructor(color?: number, intensity?: number);
  }
  export class DirectionalLight {
    position: { set(x: number, y: number, z: number): void };
    constructor(color?: number, intensity?: number);
  }
  export class BufferAttribute {
    array: Float32Array;
    count: number;
    needsUpdate: boolean;
  }
  export class PlaneGeometry {
    attributes: { position: BufferAttribute };
    constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
    rotateX(angle: number): void;
    computeVertexNormals(): void;
    dispose(): void;
  }
  export class MeshPhongMaterial {
    constructor(params?: Record<string, unknown>);
    dispose(): void;
  }
  export class MeshBasicMaterial {
    constructor(params?: Record<string, unknown>);
    dispose(): void;
  }
  export class Mesh {
    position: { x: number; y: number; z: number; copy(v: unknown): void };
    constructor(geometry: PlaneGeometry, material: MeshPhongMaterial | MeshBasicMaterial);
  }
  export class Clock {
    getElapsedTime(): number;
  }
  export const DoubleSide: number;
}
