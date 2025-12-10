import { Engine, Scene, Vector3, HemisphericLight, DirectionalLight, ShadowGenerator } from "@babylonjs/core";

export class BabylonEngine {
    private engine: Engine;
    private scene: Scene;
    private canvas: HTMLCanvasElement;
    private shadowGenerator: ShadowGenerator | null = null;

    constructor(canvasId: string) {
        const canvasElement = document.getElementById(canvasId);
        if (!canvasElement) {
            throw new Error(`Canvas element with id '${canvasId}' not found`);
        }
        this.canvas = canvasElement as unknown as HTMLCanvasElement;
        this.engine = new Engine(this.canvas, true);
        this.scene = new Scene(this.engine);

        this.setupLighting();
        this.setupShadows();

        // Start the render loop
        this.engine.runRenderLoop(() => {
            this.scene.render();
        });

        // Handle window resize
        window.addEventListener('resize', () => {
            this.engine.resize();
        });
    }

    private setupLighting(): void {
        // Ambient light
        const ambientLight = new HemisphericLight("ambientLight", new Vector3(0, 1, 0), this.scene);
        ambientLight.intensity = 0.6;

        // Directional light for shadows
        const directionalLight = new DirectionalLight("directionalLight", new Vector3(-1, -1, -1), this.scene);
        directionalLight.position = new Vector3(20, 40, 20);
        directionalLight.intensity = 0.8;
    }

    private setupShadows(): void {
        const directionalLight = this.scene.getLightByName("directionalLight") as DirectionalLight;
        if (directionalLight) {
            this.shadowGenerator = new ShadowGenerator(1024, directionalLight);
            this.shadowGenerator.useExponentialShadowMap = true;
        }
    }

    public getScene(): Scene {
        return this.scene;
    }

    public getEngine(): Engine {
        return this.engine;
    }

    public getShadowGenerator(): ShadowGenerator | null {
        return this.shadowGenerator;
    }

    public dispose(): void {
        this.engine.dispose();
    }
}