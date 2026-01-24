import { Scene, Mesh, Vector3, Color3, StandardMaterial, MeshBuilder, AbstractMesh, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import type { RoomInstance } from "../components/MultiRoomManager";


export interface FurnitureDimensions {
    width: number;
    height: number;
    depth: number;
    seatHeight?: number;
    backrestAngle?: number;
    thickness?: number;
    seatThickness?: number;
    backrestThickness?: number;
    topThickness?: number;
    legDiameter?: number;
    legInset?: number;
    numberOfPillows?: number;
    doorCount?: number;
}

export interface FurnitureItem {
    id: string;
    name: string;
    mesh: AbstractMesh;
    room?: RoomInstance | null;
    originalPosition: Vector3;
    originalRotation: Vector3;
    originalScaling: Vector3;
    bounds: FurnitureDimensions;
    systemDefined?: boolean;
}

export interface FurnitureConfig {
    name: string;
    modelPath?: string;
    fallbackGeometry: {
        type: 'box' | 'cylinder' | 'sphere' | 'bed' | 'table' | 'chair' | 'sofa' | 'divan' | 'bookshelf' | 'almirah';
        dimensions: FurnitureDimensions;
    };
    color: Color3;
}

export class FurnitureManager {
    private scene: Scene;
    private furnitureItems: Map<string, FurnitureItem> = new Map();
    private selectedItem: FurnitureItem | null = null;
    private isColliding: boolean = false;
    private onFurnitureAddedCallback: ((item: FurnitureItem) => void) | null = null;
    private onSelectionChangedCallback: ((item: FurnitureItem | null) => void) | null = null;
    private onDeSelectionCallback: (() => void) | null = null;

    constructor(scene: Scene) {
        this.scene = scene;
    }

    public setOnFurnitureAddedCallback(callback: (item: FurnitureItem) => void): void {
        this.onFurnitureAddedCallback = callback;
    }

    public setOnSelectionChangedCallback(callback: (item: FurnitureItem | null) => void): void {
        this.onSelectionChangedCallback = callback;
    }

    public setOnDeSelectionCallback(callback: () => void): void {
        this.onDeSelectionCallback = callback;
    }

    public getFurnitureConfigs(): FurnitureConfig[] {
        const furnitureConfigs: FurnitureConfig[] = [
            {
                name: "Chair",
                fallbackGeometry: {
                    type: 'chair',
                    dimensions: { width: 14, depth: 17, height: 35, seatHeight: 16, backrestAngle: -10, seatThickness: 2, backrestThickness: 1, legDiameter: 1, legInset: 0.8 }
                },
                color: new Color3(0.6, 0.4, 0.2)
            },
            {
                name: "Sofa",
                fallbackGeometry: {
                    type: 'sofa',
                    dimensions: { width: 40, depth: 20, height: 20, seatHeight: 4, backrestAngle: -10, seatThickness: 8, backrestThickness: 4, legDiameter: 2 }
                },
                color: new Color3(0.6, 0.4, 0.2)
            },
            {
                name: "Divan",
                fallbackGeometry: {
                    type: 'divan',
                    dimensions: { width: 20, depth: 40, height: 20, seatHeight: 4, backrestAngle: -10, seatThickness: 8, backrestThickness: 4, legDiameter: 2  }
                },
                color: new Color3(0.6, 0.4, 0.2)
            },
            {
                name: "Table",
                fallbackGeometry: {
                    type: 'table',
                    dimensions: { width: 40, height: 30, depth: 24, topThickness: 1.6, legDiameter: 1.6, legInset: 2 }
                },
                color: new Color3(0.4, 0.3, 0.2)
            },
            {
                name: "Dining Table",
                fallbackGeometry: {
                    type: 'table',
                    dimensions: { width: 60, height: 30, depth: 39, topThickness: 1.6, legDiameter: 1.6, legInset: 2 }
                },
                color: new Color3(0.4, 0.3, 0.2)
            },
            {
                name: "Bed",
                fallbackGeometry: {
                    type: 'bed',
                    dimensions: { width: 40, height: 20, depth: 80, topThickness: 8, numberOfPillows: 1 }
                },
                color: new Color3(0.8, 0.7, 0.6)
            },
            {
                name: "Single Bed",
                fallbackGeometry: {
                    type: 'bed',
                    dimensions: { width: 40, height: 20, depth: 80, topThickness: 8, numberOfPillows: 1 }
                },
                color: new Color3(0.8, 0.7, 0.6)
            },
            {
                name: "Double Bed",
                fallbackGeometry: {
                    type: 'bed',
                    dimensions: { width: 60, height: 20, depth: 84, topThickness: 8, numberOfPillows: 2 }
                },
                color: new Color3(0.8, 0.7, 0.6)
            },
            {
                name: "King Size Bed",
                fallbackGeometry: {
                    type: 'bed',
                    dimensions: { width: 78, height: 20, depth: 84, topThickness: 8, numberOfPillows: 2 }
                },
                color: new Color3(0.8, 0.7, 0.6)
            },
            {
                name: "Bookshelf",
                fallbackGeometry: {
                    type: 'bookshelf',
                    dimensions: { width: 32, height: 48, depth: 12 }
                },
                color: new Color3(0.5, 0.3, 0.1)
            },
            {
                name: "Almirah",
                fallbackGeometry: {
                    type: 'almirah',
                    dimensions: { width: 48, height: 48, depth: 24 }
                },
                color: new Color3(0.5, 0.3, 0.1)
            },
            {
                name: "Almirah 3 Door",
                fallbackGeometry: {
                    type: 'almirah',
                    dimensions: { width: 48, height: 48, depth: 24, doorCount: 3  }
                },
                color: new Color3(0.5, 0.3, 0.1)
            }
        ];
        return furnitureConfigs;
    }

    public async loadPredefinedFurniture(): Promise<void> {
        const furnitureConfigs = this.getFurnitureConfigs();

        for (const config of furnitureConfigs) {
            await this.createFurnitureFromConfig(config);
        }
    }

    private async createFurnitureFromConfig(config: FurnitureConfig): Promise<void> {
        let mesh: AbstractMesh;

        // Try to load glTF model first, fallback to geometry
        if (config.modelPath) {
            try {
                const result = await SceneLoader.ImportMeshAsync("", "/models/", config.modelPath, this.scene);
                mesh = result.meshes[0];
            } catch {
                console.warn(`Failed to load model ${config.modelPath}, using fallback geometry`);
                mesh = this.createFallbackGeometry(config);
            }
        } else {
            mesh = this.createFallbackGeometry(config);
        }

        // Set initial position outside the room
        mesh.position = new Vector3(-50, 0, 0);
        mesh.setEnabled(false); // Hidden by default

        const furnitureItem: FurnitureItem = {
            id: this.generateId(),
            name: config.name,
            mesh: mesh,
            originalPosition: mesh.position.clone(),
            originalRotation: mesh.rotation.clone(),
            originalScaling: mesh.scaling.clone(),
            bounds: config.fallbackGeometry.dimensions,
            systemDefined: true
        };

        this.furnitureItems.set(furnitureItem.id, furnitureItem);
    }

    private createFallbackGeometry(config: FurnitureConfig): Mesh {
        let mesh: Mesh;
        const { dimensions } = config.fallbackGeometry;

        switch (config.fallbackGeometry.type) {
            case 'box':
                mesh = MeshBuilder.CreateBox(
                    config.name,
                    { width: dimensions.width, height: dimensions.height, depth: dimensions.depth },
                    this.scene
                );
                break;
            case 'cylinder':
                mesh = MeshBuilder.CreateCylinder(
                    config.name,
                    { height: dimensions.height, diameter: dimensions.width },
                    this.scene
                );
                break;
            case 'sphere':
                mesh = MeshBuilder.CreateSphere(
                    config.name,
                    { diameter: dimensions.width },
                    this.scene
                );
                break;
            case 'bed':
                mesh = this.drawBed({ ...dimensions });
                break
            case 'table':
                mesh = this.drawTable({ ...dimensions });
                break
            case 'chair':
            case 'sofa':
            case 'divan':
                mesh = this.drawChair({ ...dimensions });
                break;
            case 'bookshelf':
                mesh = this.drawBookshelf({ ...dimensions });
                break;
            case 'almirah':
                mesh = this.drawAlmirah({ ...dimensions });
                break;
            default:
                mesh = MeshBuilder.CreateBox(
                    config.name,
                    { width: dimensions.width, height: dimensions.height, depth: dimensions.depth },
                    this.scene
                );
        }

        // Apply material
        const material = new StandardMaterial(`${config.name}Material`, this.scene);
        material.diffuseColor = config.color;
        material.specularColor = new Color3(0.1, 0.1, 0.1);
        mesh.material = material;

        // Ensure mesh is pickable
        mesh.isPickable = true;

        return mesh;
    }

    public addFurnitureToRoom(furnitureName: string, position: Vector3, roomInstance?: RoomInstance | null): FurnitureItem | null {
        const template = Array.from(this.furnitureItems.values()).find(item => item.name === furnitureName);
        if (!template) return null;

        // Clone the template
        const newMesh = template.mesh.clone(`${furnitureName}_${this.generateId()}`, null);
        if (!newMesh) {
            return null;
        }

        if (roomInstance) {
            newMesh.position = new Vector3(position.x + roomInstance.position.x, position.y, position.z + roomInstance.position.z);
            newMesh.setEnabled(true);
        } else {
            newMesh.position = position;
            newMesh.setEnabled(true);
        }

        // Ensure the mesh is pickable
        newMesh.isPickable = true;

        // If it's a cloned mesh, ensure it has proper picking properties
        if (newMesh.material) {
            // Clone the material too to avoid sharing
            const clonedMaterial = template.mesh.material?.clone(`${furnitureName}_${this.generateId()}_material`);
            if (clonedMaterial) {
                newMesh.material = clonedMaterial;
            }
        }

        const furnitureItem: FurnitureItem = {
            id: this.generateId(),
            name: furnitureName,
            mesh: newMesh,
            room: roomInstance,
            originalPosition: position.clone(),
            originalRotation: newMesh.rotation.clone(),
            originalScaling: newMesh.scaling.clone(),
            bounds: template.bounds
        };

        this.furnitureItems.set(furnitureItem.id, furnitureItem);

        // Notify drag controller about new furniture
        if (this.onFurnitureAddedCallback) {
            this.onFurnitureAddedCallback(furnitureItem);
        }

        return furnitureItem;
    }

    public removeFurniture(id: string): void {
        const item = this.furnitureItems.get(id);
        if (item) {
            item.mesh.dispose();
            this.furnitureItems.delete(id);
            if (this.selectedItem?.id === id) {
                this.selectedItem = null;
            }
        }
    }

    public selectFurniture(id: string): FurnitureItem | null {
        const item = this.furnitureItems.get(id);
        if (item) {
            this.selectedItem = item;
            this.highlightMesh(item.mesh, new Color3(0, 1, 0)); // Green highlight

            // Notify UI callback
            if (this.onSelectionChangedCallback) {
                this.onSelectionChangedCallback(item);
            }

            return item;
        }
        return null;
    }

    public deselectFurniture(): void {
        this.getAllFurniture().forEach(item => {
            this.unhighlightMesh(item.mesh);
        });

        if (this.onDeSelectionCallback) {
            this.onDeSelectionCallback();
        }
        // if (this.selectedItem) {
        //     this.unhighlightMesh(this.selectedItem.mesh);
        //     this.selectedItem = null;

        //     // Notify UI callback
        //     if (this.onSelectionChangedCallback) {
        //         this.onSelectionChangedCallback(null);
        //     }
        // }
    }

    public getSelectedFurniture(): FurnitureItem | null {
        return this.selectedItem;
    }

    public updateDimensions(dimensions: FurnitureDimensions): void {
        if (!this.selectedItem) {
            console.warn("No furniture selected for dimension update");
            return;
        }

        const item = this.selectedItem;
        const wasSelected = this.selectedItem?.id === item.id;

        // Store current state
        const currentPosition = item.mesh.position.clone();
        const currentRotation = item.mesh.rotation.clone();
        const currentScaling = item.mesh.scaling.clone();
        const currentMaterial = item.mesh.material;
        const isEnabled = item.mesh.isEnabled();
        const originalMeshName = item.mesh.name; // Preserve the original mesh name

        // Create new furniture config with updated dimensions
        const config: FurnitureConfig = {
            name: item.name,
            fallbackGeometry: {
                type: this.getFurnitureType(item.name),
                dimensions: { ...item.bounds, ...dimensions },
            },
            color: currentMaterial ? (currentMaterial as StandardMaterial).diffuseColor : new Color3(0.6, 0.4, 0.2),
        };
        console.log("Updating furniture dimensions with config:", config)

        // Create new mesh with updated dimensions
        const newMesh = this.createFallbackGeometry(config);

        // Restore the original mesh name for proper drag controller lookup
        newMesh.name = originalMeshName;

        // Apply stored state to new mesh
        newMesh.position = currentPosition;
        newMesh.rotation = currentRotation;
        newMesh.scaling = currentScaling;
        newMesh.setEnabled(isEnabled);
        newMesh.isPickable = true;

        // Dispose old mesh
        item.mesh.dispose();

        // Update the furniture item with new mesh and bounds
        item.mesh = newMesh;
        item.bounds = { ...item.bounds, ...dimensions };

        // Notify drag controller and other systems about the updated furniture
        if (this.onFurnitureAddedCallback) {
            this.onFurnitureAddedCallback(item);
        }

        // Re-establish selection if it was selected before
        if (wasSelected) {
            // Re-select the item to restore selection state
            this.selectedItem = item;
            this.highlightMesh(newMesh, new Color3(0, 1, 0));

            // Notify selection callback
            if (this.onSelectionChangedCallback) {
                this.onSelectionChangedCallback(item);
            }
        }

        console.log(`Updated dimensions for ${item.name}:`, dimensions);
    }

    private getFurnitureType(name: string): 'box' | 'cylinder' | 'sphere' | 'bed' | 'table' | 'chair' | 'sofa' | 'divan' | 'bookshelf' | 'almirah' {
        const lowerName = name.toLowerCase();

        if (lowerName.includes('bed')) return 'bed';
        if (lowerName.includes('table')) return 'table';
        if (lowerName.includes('chair')) return 'chair';
        if (lowerName.includes('sofa')) return 'sofa';
        if (lowerName.includes('divan')) return 'divan';
        if (lowerName.includes('bookshelf')) return 'bookshelf';
        if (lowerName.includes('almirah')) return 'almirah';

        // Default fallback
        return 'box';
    }

    public getSelectedFurnitureDimensions(): FurnitureDimensions | null {
        if (!this.selectedItem) {
            return null;
        }
        return { ...this.selectedItem.bounds };
    }

    public checkRoomBounds(item: FurnitureItem, roomBounds: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
        const position = item.mesh.position;
        const bounds = item.bounds;
        const rotationY = item.mesh.rotation.y * (180 / Math.PI);
        const width = bounds.width * item.mesh.scaling.x;
        const depth = bounds.depth * item.mesh.scaling.z;

        let minX = position.x - width / 2;
        let maxX = position.x + width / 2;
        let minZ = position.z - depth / 2;
        let maxZ = position.z + depth / 2;

        if (rotationY === 90 || rotationY === -270 || rotationY === 270 || rotationY === -90) {
            minX = position.x - depth / 2;
            maxX = position.x + depth / 2;
            minZ = position.z - width / 2;
            maxZ = position.z + width / 2;
        }

        const isOutOfBounds = minX < roomBounds.minX || maxX > roomBounds.maxX ||
                             minZ < roomBounds.minZ || maxZ > roomBounds.maxZ;

        if (isOutOfBounds !== this.isColliding) {
            this.isColliding = isOutOfBounds;
            this.highlightCollision(item, isOutOfBounds);
        }

        return isOutOfBounds;
    }

    public checkCollision(item: FurnitureItem, highlight?: boolean): boolean {
        let collision = false;
        this.getAllFurniture().forEach(otherItem => {
            if (otherItem.id === item.id) return;
            if (otherItem.systemDefined) return;
            if (item.room?.id !== otherItem.room?.id) return;
            if (item.mesh.intersectsMesh(otherItem.mesh, false)) {
                if ((this.getFurnitureType(item.name) === 'chair' && this.getFurnitureType(otherItem.name) === 'table') ||
                    (this.getFurnitureType(item.name) === 'table' && this.getFurnitureType(otherItem.name) === 'chair')) {
                    return;
                }
                collision = true;
                console.log('Collision detected between', item.name, 'and', otherItem.name);
            }
        });

        if (collision) {
            if (highlight) {
                this.highlightCollision(item, true);
            }
        } else {
            if (highlight) {
                this.highlightCollision(item, false);
            }
        }

        return collision;
    }

    public highlightCollision(item: FurnitureItem, isColliding: boolean): void {
        const color = isColliding ? new Color3(1, 0, 0) : new Color3(0, 1, 0); // Red for collision, green for selection
        this.highlightMesh(item.mesh, color);
    }

    private highlightMesh(mesh: AbstractMesh, color: Color3): void {
        const material = mesh.material as StandardMaterial;
        if (material) {
            material.emissiveColor = color.scale(0.3);
        }
    }

    private unhighlightMesh(mesh: AbstractMesh): void {
        const material = mesh.material as StandardMaterial;
        if (material) {
            material.emissiveColor = new Color3(0, 0, 0);
        }
    }

    public getAllFurniture(): FurnitureItem[] {
        return Array.from(this.furnitureItems.values());
    }

    public getAvailableFurnitureTypes(): string[] {
        const types = new Set<string>();
        this.furnitureItems.forEach(item => types.add(item.name));
        return Array.from(types);
    }

    private generateId(): string {
        return Math.random().toString(36).substr(2, 9);
    }

    public dispose(): void {
        this.furnitureItems.forEach(item => item.mesh.dispose());
        this.furnitureItems.clear();
        this.selectedItem = null;
    }

    public drawChair({ width = 18, depth = 18, height = 40, seatHeight = 18, seatThickness = 2, backrestAngle = -10, backrestThickness = 0.8, legDiameter = 1.5, legInset = 2 }: FurnitureDimensions): Mesh {
        // Seat
        const seat = MeshBuilder.CreateBox("seat", { width, depth, height: seatThickness }, this.scene);
        seat.position.y = seatHeight + seatThickness / 2;

        // Backrest
        const backrestHeight = height - seatHeight;
        const back = MeshBuilder.CreateBox("back", { width, height: backrestHeight, depth: backrestThickness }, this.scene);
        const xHeight = backrestHeight * Math.cos(backrestAngle * Math.PI / 180);
        const zLength = backrestHeight * Math.sin(backrestAngle * Math.PI / 180);
        back.position.y = seatHeight + xHeight / 2 + backrestThickness;
        back.position.z = (zLength - depth) / 2 + backrestThickness / 2;
        back.rotation.x = backrestAngle * (Math.PI / 180);

        // Legs
        const legParams = { height: seatHeight, diameter: legDiameter };
        const leg1 = MeshBuilder.CreateCylinder("leg1", legParams, this.scene);
        const leg2 = leg1.clone("leg2");
        const leg3 = leg1.clone("leg3");
        const leg4 = leg1.clone("leg4");

        const legOffsetW = width / 2 - legInset;
        const legOffsetD = depth / 2 - legInset;
        leg1.position.set(legOffsetW, legParams.height / 2, legOffsetD);
        leg2.position.set(-legOffsetW, legParams.height / 2, legOffsetD);
        leg3.position.set(legOffsetW, legParams.height / 2, -legOffsetD);
        leg4.position.set(-legOffsetW, legParams.height / 2, -legOffsetD);

        // Material
        const mat = new StandardMaterial("chairMat", this.scene);
        mat.diffuseColor = new Color3(0.6, 0.3, 0.1);
        seat.material = mat;
        back.material = mat;
        leg1.material = leg2.material = leg3.material = leg4.material = mat;

        // Merge all meshes into one
        const meshesToMerge = [seat, back, leg1, leg2, leg3, leg4];
        const mergedMesh = Mesh.MergeMeshes(meshesToMerge, true, true, undefined, false, true);

        if (mergedMesh) {
            mergedMesh.name = "chair";
            mergedMesh.material = mat;
            return mergedMesh;
        } else {
            // Fallback: return the seat as the main mesh with others as children
            back.parent = seat;
            leg1.parent = seat;
            leg2.parent = seat;
            leg3.parent = seat;
            leg4.parent = seat;
            seat.name = "chair";
            return seat;
        }
    }

    public drawTable({
        width = 36,
        depth = 24,
        height = 30,
        topThickness = 1.5,
        legDiameter = 1.5,
        legInset = 2
    }: FurnitureDimensions): Mesh {
        // --- Table Top ---
        const top = MeshBuilder.CreateBox("tableTop", { width, depth, height: topThickness }, this.scene);
        top.position.y = height - topThickness / 2;

        // --- Table Legs ---
        const legHeight = height - topThickness;
        const legParams = { height: legHeight, diameter: legDiameter };
        const leg1 = MeshBuilder.CreateCylinder("leg1", legParams, this.scene);
        const leg2 = leg1.clone("leg2");
        const leg3 = leg1.clone("leg3");
        const leg4 = leg1.clone("leg4");

        const halfWidth = width / 2 - legInset;
        const halfDepth = depth / 2 - legInset;

        leg1.position.set( halfWidth,  legHeight / 2,  halfDepth);
        leg2.position.set(-halfWidth,  legHeight / 2,  halfDepth);
        leg3.position.set( halfWidth,  legHeight / 2, -halfDepth);
        leg4.position.set(-halfWidth,  legHeight / 2, -halfDepth);

        // --- Material ---
        const mat = new StandardMaterial("tableMat", this.scene);
        mat.diffuseColor = new Color3(0.5, 0.3, 0.1);

        [top, leg1, leg2, leg3, leg4].forEach(p => p.material = mat);

        // --- Merge all parts into one mesh ---
        const meshesToMerge = [top, leg1, leg2, leg3, leg4];
        const mergedMesh = Mesh.MergeMeshes(meshesToMerge, true, true, undefined, false, true);

        if (mergedMesh) {
            mergedMesh.name = "table";
            mergedMesh.material = mat;
            return mergedMesh;
        } else {
            // Fallback in case merge fails
            leg1.parent = top;
            leg2.parent = top;
            leg3.parent = top;
            leg4.parent = top;
            top.name = "table";
            return top;
        }
    }

    public drawBed({
        width = 40,
        depth = 80,
        height = 20,
        topThickness = 3,
        legDiameter = 2,
        legInset = 2,
        numberOfPillows = 2
    }: FurnitureDimensions): Mesh {
        // --- BED BASE ---
        const base = MeshBuilder.CreateBox("bedBase", { width, depth, height: topThickness }, this.scene);
        base.position.y = height - topThickness / 2;

        // --- BED LEGS ---
        const legHeight = height - topThickness;
        const legParams = { height: legHeight, diameter: legDiameter };
        const leg1 = MeshBuilder.CreateCylinder("leg1", legParams, this.scene);
        const leg2 = leg1.clone("leg2");
        const leg3 = leg1.clone("leg3");
        const leg4 = leg1.clone("leg4");

        const halfW = width / 2 - legInset;
        const halfD = depth / 2 - legInset;

        leg1.position.set( halfW,  legHeight / 2,  halfD);
        leg2.position.set(-halfW,  legHeight / 2,  halfD);
        leg3.position.set( halfW,  legHeight / 2, -halfD);
        leg4.position.set(-halfW,  legHeight / 2, -halfD);

        // --- PILLOW ---
        const pillowCount = numberOfPillows ? ([0, 1, 2].includes(numberOfPillows) ? numberOfPillows : 2) : 2;
        const pillowThickness = topThickness * 0.6;
        const pillowWidth = width * 0.45;
        const pillowDepth = width * 0.25;
        const pillows: Mesh[] = [];

        for (let i = 0; i < pillowCount; i++) {
            const pillow = MeshBuilder.CreateBox("pillow" + i, {
                width: pillowWidth,
                height: pillowThickness,
                depth: pillowDepth
            }, this.scene);
            pillow.position.x = pillowCount != 2 ? 0 : (width / 4 * (i == 0 ? 1 : -1)); //-width / 4 + i * (width / (pillowCount - 1));
            pillow.position.y = height + pillowThickness / 2;
            pillow.position.z = depth / 2 - pillowDepth / 2 - 5; // near head area
            pillows.push(pillow);
        }

        // --- MATERIALS ---
        const bedMat = new StandardMaterial("bedMat", this.scene);
        bedMat.diffuseColor = new Color3(0.7, 0.6, 0.4);

        const pillowMat = new StandardMaterial("pillowMat", this.scene);
        pillowMat.diffuseColor = new Color3(0.9, 0.9, 0.95);

        [base, leg1, leg2, leg3, leg4].forEach(m => m.material = bedMat);
        pillows.forEach(p => p.material = pillowMat);

        // --- MERGE MESHES ---
        const meshesToMerge = [base, leg1, leg2, leg3, leg4, ...pillows];
        const mergedMesh = Mesh.MergeMeshes(meshesToMerge, true, true, undefined, false, true);

        if (mergedMesh) {
            mergedMesh.name = "bed";
            return mergedMesh;
        } else {
            // fallback: group under base
            [leg1, leg2, leg3, leg4, ...pillows].forEach(m => m.parent = base);
            base.name = "bed";
            return base;
        }
    }

    public drawBookshelf({
        width = 32,
        depth = 12,
        height = 48,
        thickness = 1.5,
        topThickness = 1.5,
    }: FurnitureDimensions): Mesh {
        const shelfCount = 4; // number of internal shelves

        // --- MAIN FRAME PARTS ---
        const sideHeight = height;
        const sideDepth = depth;
        const sideWidth = thickness;

        const leftSide = MeshBuilder.CreateBox("leftSide", { width: sideWidth, height: sideHeight, depth: sideDepth }, this.scene);
        const rightSide = MeshBuilder.CreateBox("rightSide", { width: sideWidth, height: sideHeight, depth: sideDepth }, this.scene);

        const back = MeshBuilder.CreateBox("backPanel", { width, height, depth: thickness / 2 }, this.scene);

        // --- SHELVES ---
        const shelves: Mesh[] = [];
        const shelfSpacing = height / (shelfCount + 1);

        for (let i = 1; i <= shelfCount; i++) {
            const shelf = MeshBuilder.CreateBox("shelf" + i, { width: width - sideWidth * 2, height: topThickness, depth }, this.scene);
            shelf.position.y = i * shelfSpacing;
            shelves.push(shelf);
        }

        // --- POSITION FRAME ---
        leftSide.position.x = -width / 2 + sideWidth / 2;
        rightSide.position.x = width / 2 - sideWidth / 2;
        leftSide.position.y = rightSide.position.y = height / 2;
        back.position.z = depth / 2 + (thickness / 4);
        back.position.y = height / 2;

        // --- MATERIAL ---
        const mat = new StandardMaterial("shelfMat", this.scene);
        mat.diffuseColor = new Color3(0.6, 0.4, 0.2);

        [leftSide, rightSide, back, ...shelves].forEach(m => m.material = mat);

        // --- MERGE ALL ---
        const meshesToMerge = [leftSide, rightSide, back, ...shelves];
        const merged = Mesh.MergeMeshes(meshesToMerge, true, true, undefined, false, true);

        if (merged) {
            merged.name = "bookshelf";
            merged.material = mat;
            return merged;
        } else {
            // fallback grouping
            rightSide.parent = leftSide;
            back.parent = leftSide;
            shelves.forEach(s => s.parent = leftSide);
            leftSide.name = "bookshelf";
            return leftSide;
        }
    }

    public drawAlmirah({
        width = 120,
        height = 200,
        depth = 60,
        thickness = 4,
        doorCount = 2
    }: FurnitureDimensions & { doorCount?: number }): Mesh {
        // --- BODY FRAME ---
        const sidePanel = MeshBuilder.CreateBox("sidePanel", { width: thickness, height, depth }, this.scene);
        const leftSide = sidePanel;
        const rightSide = sidePanel.clone("rightSide");

        const topPanel = MeshBuilder.CreateBox("topPanel", { width, height: thickness, depth }, this.scene);
        const bottomPanel = MeshBuilder.CreateBox("bottomPanel", { width, height: thickness, depth }, this.scene);
        const backPanel = MeshBuilder.CreateBox("backPanel", { width, height, depth: thickness / 2 }, this.scene);

        // --- POSITION FRAME ---
        leftSide.position.x = -width / 2 + thickness / 2;
        rightSide.position.x = width / 2 - thickness / 2;
        leftSide.position.y = rightSide.position.y = height / 2;

        topPanel.position.y = height - thickness / 2;
        bottomPanel.position.y = thickness / 2;

        backPanel.position.z = -depth / 2 + thickness / 4;
        backPanel.position.y = height / 2;

        // --- DOORS ---
        const doorWidth = (width - thickness * 2) / doorCount;
        const doors: Mesh[] = [];

        for (let i = 0; i < doorCount; i++) {
            const door = MeshBuilder.CreateBox("door" + i, {
                width: doorWidth,
                height: height - thickness * 2,
                depth: thickness / 1.5
            }, this.scene);

            // Each door positioned along width front face
            door.position.x = -width / 2 + thickness + doorWidth / 2 + i * doorWidth;
            door.position.y = height / 2;
            door.position.z = depth / 2 - (thickness / 2);
            doors.push(door);
        }

        // --- MATERIALS ---
        const bodyMat = new StandardMaterial("almirahBodyMat", this.scene);
        bodyMat.diffuseColor = new Color3(0.5, 0.3, 0.1);

        const doorMat = new StandardMaterial("almirahDoorMat", this.scene);
        doorMat.diffuseColor = new Color3(0.4, 0.2, 0.05);

        [leftSide, rightSide, topPanel, bottomPanel, backPanel].forEach(p => p.material = bodyMat);
        doors.forEach(d => d.material = doorMat);

        // --- MERGE ALL ---
        const meshesToMerge = [leftSide, rightSide, topPanel, bottomPanel, backPanel, ...doors];
        const merged = Mesh.MergeMeshes(meshesToMerge, true, true, undefined, false, true);

        if (merged) {
            merged.name = "almirah";
            merged.material = bodyMat;
            return merged;
        } else {
            rightSide.parent = leftSide;
            topPanel.parent = leftSide;
            bottomPanel.parent = leftSide;
            backPanel.parent = leftSide;
            doors.forEach(d => d.parent = leftSide);
            leftSide.name = "almirah";
            return leftSide;
        }
    }
}