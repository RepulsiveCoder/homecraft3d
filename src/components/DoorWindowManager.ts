import { Scene, Vector3, Mesh, StandardMaterial, Color3, MeshBuilder, PointerEventTypes, PickingInfo } from "@babylonjs/core";
import type { RoomDimensions } from "./Room";

export interface DoorWindowItem {
    id: string;
    type: 'door' | 'window';
    mesh: Mesh;
    wall: 'north' | 'south' | 'east' | 'west';
    position: number; // 0-1 along the wall
    width: number;
    height: number;
    roomId: string;
}

export class DoorWindowManager {
    private scene: Scene;
    private items: Map<string, DoorWindowItem> = new Map();
    private selectedItem: DoorWindowItem | null = null;
    private isDragging: boolean = false;
    private canvas: HTMLCanvasElement;
    private getRoomDataCallback?: (roomId: string) => { dimensions: RoomDimensions; position: Vector3 } | null;

    private doorMaterial!: StandardMaterial;
    private windowMaterial!: StandardMaterial;

    constructor(scene: Scene, canvas: HTMLCanvasElement) {
        this.scene = scene;
        this.canvas = canvas;
        this.createMaterials();
        this.setupDragControls();
    }

    private createMaterials(): void {
        // Door material
        this.doorMaterial = new StandardMaterial("doorMaterial", this.scene);
        this.doorMaterial.diffuseColor = new Color3(0.6, 0.3, 0.1); // Brown wood
        this.doorMaterial.specularColor = new Color3(0.1, 0.1, 0.1);

        // Window material
        this.windowMaterial = new StandardMaterial("windowMaterial", this.scene);
        this.windowMaterial.diffuseColor = new Color3(0.7, 0.9, 1.0); // Light blue glass
        this.windowMaterial.alpha = 0.3;
        this.windowMaterial.specularColor = new Color3(0.8, 0.8, 0.8);
    }

    public addDoor(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 2,
        height: number = 2.5,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero()
    ): string {
        const id = this.generateId();

        // Create door mesh
        const doorMesh = MeshBuilder.CreateBox(`door_${id}`, {
            width: width,
            height: height,
            depth: 0.1
        }, this.scene);

        doorMesh.material = this.doorMaterial;

        // Position the door on the specified wall
        this.positionOnWall(doorMesh, wall, position, roomDimensions, roomPosition, height);

        const doorItem: DoorWindowItem = {
            id,
            type: 'door',
            mesh: doorMesh,
            wall,
            position,
            width,
            height,
            roomId
        };

        this.items.set(id, doorItem);

        return id;
    }

    public addWindow(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 1.5,
        height: number = 1.2,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero()
    ): string {
        const id = this.generateId();

        // Create window mesh
        const windowMesh = MeshBuilder.CreateBox(`window_${id}`, {
            width: width,
            height: height,
            depth: 0.05
        }, this.scene);

        windowMesh.material = this.windowMaterial;

        // Position the window on the specified wall (higher than doors)
        this.positionOnWall(windowMesh, wall, position, roomDimensions, roomPosition, height, 1.5);

        const windowItem: DoorWindowItem = {
            id,
            type: 'window',
            mesh: windowMesh,
            wall,
            position,
            width,
            height,
            roomId
        };

        this.items.set(id, windowItem);

        return id;
    }

    private positionOnWall(
        mesh: Mesh,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3,
        itemHeight: number,
        yOffset: number = 0
    ): void {
        const halfWidth = roomDimensions.width / 2;
        const halfDepth = roomDimensions.depth / 2;

        let x = 0, z = 0, rotationY = 0;

        switch (wall) {
            case 'north':
                x = (position - 0.5) * roomDimensions.width;
                z = halfDepth;
                rotationY = 0;
                break;
            case 'south':
                x = (position - 0.5) * roomDimensions.width;
                z = -halfDepth;
                rotationY = Math.PI;
                break;
            case 'east':
                x = halfWidth;
                z = (position - 0.5) * roomDimensions.depth;
                rotationY = Math.PI / 2;
                break;
            case 'west':
                x = -halfWidth;
                z = (position - 0.5) * roomDimensions.depth;
                rotationY = -Math.PI / 2;
                break;
        }

        mesh.position = new Vector3(
            x + roomPosition.x,
            itemHeight / 2 + yOffset,
            z + roomPosition.z
        );
        mesh.rotation.y = rotationY;
    }

    private setupDragControls(): void {
        this.scene.onPointerObservable.add((pointerInfo) => {
            switch (pointerInfo.type) {
                case PointerEventTypes.POINTERDOWN:
                    this.handlePointerDown(pointerInfo.pickInfo);
                    break;
                case PointerEventTypes.POINTERMOVE:
                    this.handlePointerMove(pointerInfo.pickInfo);
                    break;
                case PointerEventTypes.POINTERUP:
                    this.handlePointerUp();
                    break;
            }
        });
    }

    private handlePointerDown(pickInfo: PickingInfo | null): void {
        if (!pickInfo?.hit || !pickInfo.pickedMesh) return;

        const pickedMesh = pickInfo.pickedMesh as Mesh;
        const item = this.findItemByMesh(pickedMesh);

        if (item) {
            this.selectedItem = item;
            this.isDragging = true;

            // Highlight selected item
            this.highlightItem(item, true);

            this.canvas.style.cursor = 'grabbing';
        }
    }

    private handlePointerMove(pickInfo: PickingInfo | null): void {
        if (!this.isDragging || !this.selectedItem || !pickInfo?.hit || !pickInfo.pickedPoint) return;

        // Calculate new position along the wall
        const item = this.selectedItem;
        const currentPoint = pickInfo.pickedPoint;

        // Project the movement onto the wall to get new position
        const newPosition = this.calculateWallPosition(item, currentPoint);

        // Constrain position to 0.1 - 0.9 to keep items away from corners
        const constrainedPosition = Math.max(0.1, Math.min(0.9, newPosition));

        if (constrainedPosition !== item.position) {
            item.position = constrainedPosition;
            this.updateItemPosition(item);
        }
    }

    private handlePointerUp(): void {
        if (this.selectedItem) {
            this.highlightItem(this.selectedItem, false);
        }

        this.isDragging = false;
        this.selectedItem = null;
        this.canvas.style.cursor = 'default';
    }

    private calculateWallPosition(item: DoorWindowItem, point: Vector3): number {
        // Get room instance to calculate relative position
        const roomInstance = this.getRoomInstance(item.roomId);
        if (!roomInstance) return item.position;

        const roomDimensions = roomInstance.dimensions;
        const roomPos = roomInstance.position;

        // Calculate relative point to room center
        const relativePoint = point.subtract(roomPos);

        switch (item.wall) {
            case 'north':
            case 'south':
                return (relativePoint.x / roomDimensions.width) + 0.5;
            case 'east':
            case 'west':
                return (relativePoint.z / roomDimensions.depth) + 0.5;
            default:
                return item.position;
        }
    }

    private updateItemPosition(item: DoorWindowItem): void {
        const roomInstance = this.getRoomInstance(item.roomId);
        if (!roomInstance) return;

        const yOffset = item.type === 'window' ? 1.5 : 0;
        this.positionOnWall(
            item.mesh,
            item.wall,
            item.position,
            roomInstance.dimensions,
            roomInstance.position,
            item.height,
            yOffset
        );
    }

    private highlightItem(item: DoorWindowItem, highlight: boolean): void {
        if (highlight) {
            const highlightMaterial = new StandardMaterial("highlight", this.scene);
            highlightMaterial.emissiveColor = new Color3(0.5, 0.5, 0);
            item.mesh.material = highlightMaterial;
        } else {
            item.mesh.material = item.type === 'door' ? this.doorMaterial : this.windowMaterial;
        }
    }

    private findItemByMesh(mesh: Mesh): DoorWindowItem | null {
        for (const item of this.items.values()) {
            if (item.mesh === mesh) {
                return item;
            }
        }
        return null;
    }

    private getRoomInstance(_roomId: string): { dimensions: RoomDimensions; position: Vector3 } | null {
        // Use the callback if available
        if (this.getRoomDataCallback) {
            return this.getRoomDataCallback(_roomId);
        }

        // Fallback to default values
        return {
            dimensions: { width: 15, height: 5, depth: 10 },
            position: Vector3.Zero()
        };
    }

    public setRoomDataCallback(callback: (roomId: string) => { dimensions: RoomDimensions; position: Vector3 } | null): void {
        this.getRoomDataCallback = callback;
    }

    public removeItem(id: string): boolean {
        const item = this.items.get(id);
        if (!item) return false;

        item.mesh.dispose();
        this.items.delete(id);
        return true;
    }

    public getItemsForRoom(roomId: string): DoorWindowItem[] {
        return Array.from(this.items.values()).filter(item => item.roomId === roomId);
    }

    public getAllItems(): DoorWindowItem[] {
        return Array.from(this.items.values());
    }

    private generateId(): string {
        return `dwItem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    public dispose(): void {
        this.items.forEach(item => item.mesh.dispose());
        this.items.clear();
        this.doorMaterial.dispose();
        this.windowMaterial.dispose();
    }
}