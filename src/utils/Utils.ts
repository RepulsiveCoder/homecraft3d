import { Vector3, AbstractMesh, Color3 } from "@babylonjs/core";

export class CollisionUtils {
    /**
     * Check if a mesh is within given bounds
     */
    public static isWithinBounds(
        mesh: AbstractMesh,
        bounds: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number }
    ): boolean {
        const boundingInfo = mesh.getBoundingInfo();
        const meshMin = boundingInfo.boundingBox.minimum;
        const meshMax = boundingInfo.boundingBox.maximum;

        const worldMin = Vector3.TransformCoordinates(meshMin, mesh.getWorldMatrix());
        const worldMax = Vector3.TransformCoordinates(meshMax, mesh.getWorldMatrix());

        const withinX = worldMin.x >= bounds.minX && worldMax.x <= bounds.maxX;
        const withinZ = worldMin.z >= bounds.minZ && worldMax.z <= bounds.maxZ;

        let withinY = true;
        if (bounds.minY !== undefined && bounds.maxY !== undefined) {
            withinY = worldMin.y >= bounds.minY && worldMax.y <= bounds.maxY;
        }

        return withinX && withinZ && withinY;
    }

    /**
     * Check if two meshes are colliding
     */
    public static areColliding(mesh1: AbstractMesh, mesh2: AbstractMesh): boolean {
        const boundingInfo1 = mesh1.getBoundingInfo();
        const boundingInfo2 = mesh2.getBoundingInfo();

        return boundingInfo1.intersects(boundingInfo2, false);
    }

    /**
     * Get the center point of a mesh
     */
    public static getMeshCenter(mesh: AbstractMesh): Vector3 {
        const boundingInfo = mesh.getBoundingInfo();
        return boundingInfo.boundingBox.center;
    }

    /**
     * Get the size of a mesh
     */
    public static getMeshSize(mesh: AbstractMesh): Vector3 {
        const boundingInfo = mesh.getBoundingInfo();
        const min = boundingInfo.boundingBox.minimum;
        const max = boundingInfo.boundingBox.maximum;
        return max.subtract(min);
    }

    /**
     * Snap position to grid
     */
    public static snapToGrid(position: Vector3, gridSize: number = 1): Vector3 {
        return new Vector3(
            Math.round(position.x / gridSize) * gridSize,
            position.y,
            Math.round(position.z / gridSize) * gridSize
        );
    }
}

export class ColorUtils {
    /**
     * Convert hex color to Babylon Color3
     */
    public static hexToColor3(hex: string): Color3 {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        if (result) {
            const r = parseInt(result[1], 16) / 255;
            const g = parseInt(result[2], 16) / 255;
            const b = parseInt(result[3], 16) / 255;
            return new Color3(r, g, b);
        }
        return new Color3(1, 1, 1);
    }

    /**
     * Get random color
     */
    public static getRandomColor(): Color3 {
        return new Color3(Math.random(), Math.random(), Math.random());
    }
}

export class MathUtils {
    /**
     * Clamp a value between min and max
     */
    public static clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }

    /**
     * Linear interpolation
     */
    public static lerp(start: number, end: number, factor: number): number {
        return start + (end - start) * factor;
    }

    /**
     * Convert degrees to radians
     */
    public static degToRad(degrees: number): number {
        return degrees * (Math.PI / 180);
    }

    /**
     * Convert radians to degrees
     */
    public static radToDeg(radians: number): number {
        return radians * (180 / Math.PI);
    }
}