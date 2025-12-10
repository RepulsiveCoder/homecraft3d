import { Scene, MeshBuilder, Vector3, StandardMaterial, Color3, Mesh, GroundMesh } from "@babylonjs/core";

export interface RoomDimensions {
    width: number;
    height: number;
    depth: number;
}

export class Room {
    private scene: Scene;
    private walls: Mesh[] = [];
    private floor: GroundMesh | null = null;
    private ceiling: Mesh | null = null;
    private dimensions: RoomDimensions;

    constructor(scene: Scene, dimensions: RoomDimensions = { width: 20, height: 10, depth: 15 }) {
        this.scene = scene;
        this.dimensions = dimensions;
        this.createRoom();
    }

    private createRoom(): void {
        this.createFloor();
        this.createWalls();
        // this.createCeiling();
    }

    private createFloor(): void {
        this.floor = MeshBuilder.CreateGround(
            "floor",
            { width: this.dimensions.width, height: this.dimensions.depth },
            this.scene
        );

        const floorMaterial = new StandardMaterial("floorMaterial", this.scene);
        floorMaterial.diffuseColor = new Color3(0.8, 0.8, 0.7);
        floorMaterial.specularColor = new Color3(0.1, 0.1, 0.1);
        this.floor.material = floorMaterial;
        this.floor.receiveShadows = true;
    }

    private createWalls(): void {
        const wallMaterial = new StandardMaterial("wallMaterial", this.scene);
        wallMaterial.diffuseColor = new Color3(0.9, 0.9, 0.85);
        wallMaterial.specularColor = new Color3(0.1, 0.1, 0.1);
        // wallMaterial.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND;
        // wallMaterial.needAlphaBlending = () => { return true; };
        wallMaterial.alpha = 0.4;

        // Front wall
        const frontWall = MeshBuilder.CreateBox(
            "frontWall",
            { width: this.dimensions.width, height: this.dimensions.height, depth: 0.2 },
            this.scene
        );
        frontWall.position = new Vector3(0, this.dimensions.height / 2, this.dimensions.depth / 2);
        frontWall.material = wallMaterial;
        frontWall.receiveShadows = true;
        this.walls.push(frontWall);

        // Back wall
        const backWall = MeshBuilder.CreateBox(
            "backWall",
            { width: this.dimensions.width, height: this.dimensions.height, depth: 0.2 },
            this.scene
        );
        backWall.position = new Vector3(0, this.dimensions.height / 2, -this.dimensions.depth / 2);
        backWall.material = wallMaterial;
        backWall.receiveShadows = true;
        this.walls.push(backWall);

        // Left wall
        const leftWall = MeshBuilder.CreateBox(
            "leftWall",
            { width: 0.2, height: this.dimensions.height, depth: this.dimensions.depth },
            this.scene
        );
        leftWall.position = new Vector3(-this.dimensions.width / 2, this.dimensions.height / 2, 0);
        leftWall.material = wallMaterial;
        leftWall.receiveShadows = true;
        this.walls.push(leftWall);

        // Right wall
        const rightWall = MeshBuilder.CreateBox(
            "rightWall",
            { width: 0.2, height: this.dimensions.height, depth: this.dimensions.depth },
            this.scene
        );
        rightWall.position = new Vector3(this.dimensions.width / 2, this.dimensions.height / 2, 0);
        rightWall.material = wallMaterial;
        rightWall.receiveShadows = true;
        this.walls.push(rightWall);
    }

    // private createCeiling(): void {
    //     this.ceiling = MeshBuilder.CreateGround(
    //         "ceiling",
    //         { width: this.dimensions.width, height: this.dimensions.depth },
    //         this.scene
    //     );
    //     this.ceiling.position = new Vector3(0, this.dimensions.height, 0);
    //     this.ceiling.rotation.x = Math.PI;

    //     const ceilingMaterial = new StandardMaterial("ceilingMaterial", this.scene);
    //     ceilingMaterial.diffuseColor = new Color3(0.95, 0.95, 0.95);
    //     ceilingMaterial.specularColor = new Color3(0.1, 0.1, 0.1);
    //     this.ceiling.material = ceilingMaterial;
    //     this.ceiling.receiveShadows = true;
    // }

    public updateDimensions(newDimensions: RoomDimensions): void {
        this.dimensions = newDimensions;
        this.dispose();
        this.createRoom();
    }

    public getDimensions(): RoomDimensions {
        return { ...this.dimensions };
    }

    public getFloor(): GroundMesh | null {
        return this.floor;
    }

    public getWalls(): Mesh[] {
        return [...this.walls];
    }

    public getBounds(): { minX: number; maxX: number; minZ: number; maxZ: number } {
        return {
            minX: -this.dimensions.width / 2,
            maxX: this.dimensions.width / 2,
            minZ: -this.dimensions.depth / 2,
            maxZ: this.dimensions.depth / 2
        };
    }

    public dispose(): void {
        this.walls.forEach(wall => wall.dispose());
        this.walls = [];

        if (this.floor) {
            this.floor.dispose();
            this.floor = null;
        }

        if (this.ceiling) {
            this.ceiling.dispose();
            this.ceiling = null;
        }
    }
}