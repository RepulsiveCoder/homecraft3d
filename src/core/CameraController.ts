import { Scene, ArcRotateCamera, Vector3 } from "@babylonjs/core";

export class CameraController {
    private camera: ArcRotateCamera;

    constructor(scene: Scene, canvas: HTMLCanvasElement) {
        // Create arc rotate camera
        this.camera = new ArcRotateCamera(
            "camera",
            -Math.PI / 2, // Alpha (horizontal rotation)
            Math.PI / 3, // Beta (vertical rotation)
            500, // Radius
            Vector3.Zero(), // Target
            scene
        );

        // Attach camera controls to canvas
        this.camera.attachControl(canvas);
        this.camera.wheelDeltaPercentage = 0.01;

        // Set camera limits
        this.camera.lowerBetaLimit = 0.001;
        this.camera.upperBetaLimit = Math.PI / 2.2;
        this.camera.lowerRadiusLimit = 10;
        this.camera.upperRadiusLimit = 2000;

        // Enable panning
        this.camera.panningSensibility = 1000;
        this.camera.panningInertia = 0.1;
    }

    public getCamera(): ArcRotateCamera {
        return this.camera;
    }

    public focusOnTarget(target: Vector3, radius: number = 250): void {
        this.camera.setTarget(target);
        this.camera.radius = radius;
    }
}