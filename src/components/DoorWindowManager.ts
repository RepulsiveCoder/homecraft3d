import { Scene, Vector3, Mesh, StandardMaterial, Color3, MeshBuilder, PointerEventTypes, PickingInfo, Vector2 } from "@babylonjs/core";
import type { RoomDimensions } from "./Room";
import type { MultiRoomManager } from "./MultiRoomManager";

export class ElementBorderThickness {
    public top: number;
    public right: number;
    public bottom: number;
    public left: number;

    constructor(top: number, right: number, bottom: number, left: number) {
        this.top = top;
        this.right = right;
        this.bottom = bottom;
        this.left = left;
    }
}

export interface DoorWindowItem {
    id: string;
    type: 'door' | 'window' | 'frame' | 'tv';
    mesh: Mesh;
    wall: 'north' | 'south' | 'east' | 'west';
    position: number; // 0-1 along the wall
    width: number;
    height: number;
    roomId: string;
    yOffset?: number;
    enableVerticalDrag?: boolean;
    frameWidth?: ElementBorderThickness;
    frameDepth?: number;
    placeInsideRoom?: boolean;
}

export class DoorWindowManager {
    private scene: Scene;
    private items: Map<string, DoorWindowItem> = new Map();
    private selectedItem: DoorWindowItem | null = null;
    private isDragging: boolean = false;
    private canvas: HTMLCanvasElement;
    private multiRoomManager: MultiRoomManager;
    private getRoomDataCallback?: (roomId: string) => { dimensions: RoomDimensions; position: Vector3 } | null;
    private onDoorWindowSelectedCallback?: (item: DoorWindowItem | null) => void;
    private onDoorWindowDeselectedCallback?: (item: DoorWindowItem | null) => void;
    private onDoorWindowPositionChangedCallback?: (item: DoorWindowItem) => void;
    private materials: Map<string, StandardMaterial> = new Map();
    private frameColors: Map<string, Color3> = new Map();
    constructor(scene: Scene, canvas: HTMLCanvasElement, multiRoomManager: MultiRoomManager) {
        this.scene = scene;
        this.canvas = canvas;
        this.multiRoomManager = multiRoomManager;
        this.createMaterials();
        this.setupDragControls();
    }

    public setOnDoorWindowSelectedCallback(callback: (item: DoorWindowItem | null) => void): void {
        this.onDoorWindowSelectedCallback = callback;
    }

    public setOnDoorWindowDeselectedCallback(callback: (item: DoorWindowItem | null) => void): void {
        this.onDoorWindowDeselectedCallback = callback;
    }

    public setOnDoorWindowPositionChangedCallback(callback: (item: DoorWindowItem) => void): void {
        this.onDoorWindowPositionChangedCallback = callback;
    }

    private createMaterials(): void {
        // Door material
        const doorMaterial = Object.assign(new StandardMaterial("doorMaterial", this.scene), {
            diffuseColor: new Color3(0.6, 0.3, 0.1),
            specularColor: new Color3(0.1, 0.1, 0.1),
            emissiveColor: new Color3(0.1, 0.05, 0.02)
        });

        // Window material
        const windowMaterial = Object.assign(new StandardMaterial("windowMaterial", this.scene), {
            diffuseColor: new Color3(0.4, 0.6, 0.9),
            alpha: 0.7,
            specularColor: new Color3(0.8, 0.8, 0.8),
            emissiveColor: new Color3(0.05, 0.1, 0.15)
        });

        const frameMaterial = Object.assign(new StandardMaterial("frameMaterial", this.scene), {
            diffuseColor: new Color3(0.4, 0.9, 0.7),
            specularColor: new Color3(0.8, 0.8, 0.8),
            emissiveColor: new Color3(0.05, 0.1, 0.15)
        });

        const tvMaterial = Object.assign(new StandardMaterial("tvMaterial", this.scene), {
            diffuseColor: new Color3(0.1, 0.1, 0.1),
            specularColor: new Color3(0.8, 0.8, 0.8),
            emissiveColor: new Color3(0.05, 0.08, 0.15)
        });


        this.materials.set('door', doorMaterial);
        this.materials.set('window', windowMaterial);
        this.materials.set('frame', frameMaterial);
        this.materials.set('tv', tvMaterial);

        this.frameColors.set('door', new Color3(0.3, 0.15, 0.05));
        this.frameColors.set('window', new Color3(0.8, 0.8, 0.8));
        this.frameColors.set('frame', new Color3(0.5, 0.5, 0.5));
        this.frameColors.set('tv', new Color3(0.2, 0.2, 0.2));
    }

    public AddWallItem(
        roomId: string,
        type: 'door' | 'window' | 'frame' | 'tv',
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 2,
        height: number = 2.5,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero(),
        yOffset: number = 0,
        enableVerticalDrag: boolean = false,
        frameWidth: ElementBorderThickness = new ElementBorderThickness(3, 3, 3, 3),
        frameDepth: number = 3.0,
        placeInsideRoom: boolean = false
    ): string {
        const id = this.generateId();
        const itemMesh = MeshBuilder.CreateBox(`${type}_${id}`, { width, height, depth: 1 }, this.scene);
        itemMesh.material = this.materials.get(type)??new StandardMaterial("defaultMaterial", this.scene);
        this.createItemFrame(itemMesh, width, height, type, frameWidth, frameDepth);
        this.positionOnWall(itemMesh, wall, position, roomDimensions, roomPosition, height, yOffset, frameDepth, placeInsideRoom);
        const item: DoorWindowItem = {
            id,
            type,
            mesh: itemMesh,
            wall,
            position,
            width,
            height,
            roomId,
            yOffset,
            enableVerticalDrag,
            frameWidth,
            frameDepth,
            placeInsideRoom
        };

        const newPosition = this.calculateWallPosition(item, new Vector3((position - 0.5) * roomDimensions.width, yOffset, (position - 0.5) * roomDimensions.depth), true);
        const oldYOffset = item.yOffset;
        if (item.enableVerticalDrag) {
            if (item.yOffset!) {
                if (item.yOffset! < item.frameWidth!.bottom) item.yOffset = item.frameWidth!.bottom;
                if (item.yOffset! > roomDimensions.height - item.height - item.frameWidth!.top) {
                    item.yOffset = roomDimensions.height - item.height - item.frameWidth!.top;
                }
            }
        }
        if (newPosition !== item.position || oldYOffset !== item.yOffset) {
            console.log("Adjusted position from", item.position, "to", newPosition, "and yOffset from", oldYOffset, "to", item.yOffset);
            item.position = newPosition;
            this.updateItemPosition(item);
        }
        this.items.set(id, item);
        return id;
    }

    public addDoor(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 2,
        height: number = 2.5,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero(),
        yOffset: number = 0,
        enableVerticalDrag: boolean = false,
        frameWidth: ElementBorderThickness = new ElementBorderThickness(3, 3, 0, 3),
        frameDepth: number = 3.0
    ): string {
        return this.AddWallItem(roomId, 'door', wall, position, width, height, roomDimensions, roomPosition, yOffset, enableVerticalDrag, frameWidth, frameDepth);
    }

    public addWindow(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 1.5,
        height: number = 1.2,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero(),
        yOffset: number = 20,
        enableVerticalDrag: boolean = true,
        frameWidth: ElementBorderThickness = new ElementBorderThickness(2, 2, 2, 2),
        frameDepth: number = 3.0
    ): string {
        return this.AddWallItem(roomId, 'window', wall, position, width, height, roomDimensions, roomPosition, yOffset, enableVerticalDrag, frameWidth, frameDepth);
    }

    public addFrame(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 20,
        height: number = 18,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero(),
        yOffset: number = 0,
        enableVerticalDrag: boolean = true,
        frameWidth: ElementBorderThickness = new ElementBorderThickness(1, 1, 1, 1),
        frameDepth: number = 3.0,
        placeInsideRoom: boolean = true
    ): string {
        return this.AddWallItem(roomId, 'frame', wall, position, width, height, roomDimensions, roomPosition, yOffset, enableVerticalDrag, frameWidth, frameDepth, placeInsideRoom);
    }

    public addTV(
        roomId: string,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number = 0.5,
        width: number = 43.6,
        height: number = 24.5,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3 = Vector3.Zero(),
        yOffset: number = 1,
        enableVerticalDrag: boolean = true,
        frameWidth: ElementBorderThickness = new ElementBorderThickness(1, 1, 1, 1),
        frameDepth: number = 3.0,
        placeInsideRoom: boolean = true
    ): string {
        return this.AddWallItem(roomId, 'tv', wall, position, width, height, roomDimensions, roomPosition, yOffset, enableVerticalDrag, frameWidth, frameDepth, placeInsideRoom);
    }

    private positionOnWall(
        mesh: Mesh,
        wall: 'north' | 'south' | 'east' | 'west',
        position: number,
        roomDimensions: RoomDimensions,
        roomPosition: Vector3,
        itemHeight: number,
        yOffset: number = 0,
        frameDepth: number = 3.0,
        placeInsideRoom: boolean = false
    ): void {
        const halfWidth = roomDimensions.width / 2;
        const halfDepth = roomDimensions.depth / 2;

        let x = 0, z = 0, rotationY = 0;

        switch (wall) {
            case 'north':
                x = (position - 0.5) * roomDimensions.width;
                z = halfDepth - (placeInsideRoom ? frameDepth / 2 : 0);
                rotationY = 0;
                break;
            case 'south':
                x = (position - 0.5) * roomDimensions.width;
                z = -halfDepth + (placeInsideRoom ? frameDepth / 2 : 0);
                rotationY = Math.PI;
                break;
            case 'east':
                x = halfWidth - (placeInsideRoom ? frameDepth / 2 : 0);
                z = (position - 0.5) * roomDimensions.depth;
                rotationY = Math.PI / 2;
                break;
            case 'west':
                x = -halfWidth + (placeInsideRoom ? frameDepth / 2 : 0);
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

    public getItemPositionOnWall(item: DoorWindowItem): Vector2 {
        const meshPosition = item.mesh.position;
        const roomInstance = this.getRoomInstance(item.roomId);
        const roomDimensions = roomInstance?.dimensions;
        const roomPosition = roomInstance?.position;
        if (!roomInstance) return new Vector2(0.5, 0);

        switch (item.wall) {
            case 'north':
                return new Vector2((meshPosition.x - roomPosition!.x) / roomDimensions!.width + 0.5, item.yOffset);
            case 'south':
                return new Vector2((meshPosition.x - roomPosition!.x) / roomDimensions!.width + 0.5, item.yOffset);
            case 'east':
                return new Vector2((meshPosition.z - roomPosition!.z) / roomDimensions!.depth + 0.5, item.yOffset);
            case 'west':
                return new Vector2((meshPosition.z - roomPosition!.z) / roomDimensions!.depth + 0.5, item.yOffset);
            default:
                return new Vector2(0.5, item.yOffset || 0);
        }
    }

    private setupDragControls(): void {
        this.scene.onPointerObservable.add((pointerInfo) => {
            switch (pointerInfo.type) {
                case PointerEventTypes.POINTERDOWN:
                    this.handlePointerDown(pointerInfo.pickInfo);
                    break;
                case PointerEventTypes.POINTERMOVE:
                    let pick = pointerInfo.pickInfo!.hit ? pointerInfo.pickInfo : this.scene.pick(this.scene.pointerX, this.scene.pointerY);
                    this.handlePointerMove(pick);
                    break;
                case PointerEventTypes.POINTERUP:
                    this.handlePointerUp();
                    break;
            }
        });
    }

    public getSelectedItem(): DoorWindowItem | null {
        return this.selectedItem;
    }

    public selectDoorWindow(item: DoorWindowItem, isDragging: boolean): void {
        if (this.selectedItem && this.selectedItem.id !== item.id) {
            this.highlightItem(this.selectedItem, false);
        }
        this.selectedItem = item;
        if (isDragging === true) {
            this.isDragging = true;
            this.canvas.style.cursor = 'grabbing';
        } else if (isDragging === false) {
            this.isDragging = false;
            this.canvas.style.cursor = 'default';
        }

        this.highlightItem(item, true);
        if (this.onDoorWindowSelectedCallback) {
            this.onDoorWindowSelectedCallback(item);
        }
    }

    public deselectDoorWindow(): void {
        if (this.selectedItem) {
            this.highlightItem(this.selectedItem, false);
            this.selectedItem = null;
        }

        this.isDragging = false;
        this.canvas.style.cursor = 'default';

        if (this.onDoorWindowDeselectedCallback) {
            this.onDoorWindowDeselectedCallback(null);
        }
    }

    private handlePointerDown(pickInfo: PickingInfo | null): void {
        if (!pickInfo?.hit || !pickInfo.pickedMesh) return;

        const pickedMesh = pickInfo.pickedMesh as Mesh;
        const item = this.findItemByMesh(pickedMesh);

        if (item) {
            this.scene.activeCamera!.detachControl();
            const activeRoom = this.multiRoomManager.getActiveRoom();
            if (activeRoom && activeRoom.id !== item.roomId) {
                this.multiRoomManager.setActiveRoom(item.roomId, false);
            }
            this.selectDoorWindow(item, true);
        }
    }

    private handlePointerMove(pickInfo: PickingInfo | null): void {
        if (!this.isDragging || !this.selectedItem || !pickInfo?.hit || !pickInfo.pickedPoint) return;
        const item = this.selectedItem;
        const currentPoint = pickInfo.pickedPoint;

        const newPosition = this.calculateWallPosition(item, currentPoint);
        if (item.enableVerticalDrag) {
            if (currentPoint.y - item.height / 2 >= 0) {
                item.yOffset = currentPoint.y - item.height / 2;
                if (item.yOffset < item.frameWidth!.bottom) item.yOffset = item.frameWidth!.bottom;
                const roomInstance = this.getRoomInstance(item.roomId);
                if (roomInstance && item.yOffset > roomInstance.dimensions.height - item.height - item.frameWidth!.top) {
                    item.yOffset = roomInstance.dimensions.height - item.height - item.frameWidth!.top;
                }
            }
        }

        if (newPosition !== item.position) {
            item.position = newPosition;
            this.updateItemPosition(item);
            this.updateItemPositionUI(item);
        }
    }

    private handlePointerUp(): void {
        if (this.selectedItem) {
            // this.highlightItem(this.selectedItem, false);
        }

        this.isDragging = false;
        // this.selectedItem = null;
        this.canvas.style.cursor = 'default';
        this.scene.activeCamera!.attachControl(this.canvas);
    }

    private calculateWallPosition(item: DoorWindowItem, point: Vector3, isRelativePoint: boolean = false): number {
        const roomInstance = this.getRoomInstance(item.roomId);
        if (!roomInstance) return item.position;

        const roomDimensions = roomInstance.dimensions;
        const roomPos = roomInstance.position;

        const relativePoint = isRelativePoint ? point : point.subtract(roomPos);

        if (roomInstance) {
            let xOffset = 0;
            if (['north', 'south'].includes(item.wall)) {
                xOffset = relativePoint.x + (roomInstance.dimensions.width / 2);
                if (xOffset < item.width / 2 + item.frameWidth!.left) {
                    point.x = (isRelativePoint ? 0 : roomInstance.position.x) - (roomInstance.dimensions.width / 2) + item.width / 2 + item.frameWidth!.left;
                }
                if (xOffset > roomInstance.dimensions.width - item.width / 2 - item.frameWidth!.right) {
                    point.x = (isRelativePoint ? 0 : roomInstance.position.x) + (roomInstance.dimensions.width / 2) - item.width / 2 - item.frameWidth!.right;
                }
                const newRelativePoint = isRelativePoint ? point : point.subtract(roomPos);
                return (newRelativePoint.x / roomDimensions.width) + 0.5;
            } else {
                xOffset = relativePoint.z + (roomInstance.dimensions.depth / 2);
                if (xOffset < item.width / 2 + item.frameWidth!.left) {
                    point.z = (isRelativePoint ? 0 : roomInstance.position.z) - (roomInstance.dimensions.depth / 2) + item.width / 2 + item.frameWidth!.left;
                }
                if (xOffset > roomInstance.dimensions.depth - item.width / 2 - item.frameWidth!.right) {
                    point.z = (isRelativePoint ? 0 : roomInstance.position.z) + (roomInstance.dimensions.depth / 2) - item.width / 2 - item.frameWidth!.right;
                }
                const newRelativePoint = isRelativePoint ? point : point.subtract(roomPos);
                return (newRelativePoint.z / roomDimensions.depth) + 0.5;
            }
        }
        return item.position;
    }

    public updateItemPosition(item: DoorWindowItem, checkBound: boolean = false): void {
        const roomInstance = this.getRoomInstance(item.roomId);
        if (!roomInstance) return;

        if (checkBound === true) {
            const newPosition = this.calculateWallPosition(item, new Vector3((item.position - 0.5) * roomInstance.dimensions.width, item.yOffset, (item.position - 0.5) * roomInstance.dimensions.depth), true);
            if (newPosition !== item.position) {
                console.log("Adjusted position from", item.position, "to", newPosition);
                item.position = newPosition;
            }

            if (item.enableVerticalDrag) {
                if (item.yOffset!) {
                    if (item.yOffset! < item.frameWidth!.bottom) item.yOffset = item.frameWidth!.bottom;
                    if (item.yOffset! > roomInstance.dimensions.height - item.height - item.frameWidth!.top) {
                        item.yOffset = roomInstance.dimensions.height - item.height - item.frameWidth!.top;
                    }
                }
            }
        }

        this.positionOnWall(
            item.mesh,
            item.wall,
            item.position,
            roomInstance.dimensions,
            roomInstance.position,
            item.height,
            item.yOffset,
            item.frameDepth,
            item.placeInsideRoom
        );
    }

    public updateItemDimensions(item: DoorWindowItem): void {
        const roomInstance = this.getRoomInstance(item.roomId);
        if (!roomInstance) return;

        item.mesh.dispose();

        const mesh = MeshBuilder.CreateBox(`window_${item.id}`, { width: item.width, height: item.height, depth: 1 }, this.scene);
        mesh.material = this.materials.get(item.type)??new StandardMaterial("defaultMaterial", this.scene);
        this.createItemFrame(mesh, item.width, item.height, item.type, item.frameWidth!, item.frameDepth);
        this.positionOnWall(mesh, item.wall, item.position, roomInstance.dimensions, roomInstance.position, item.height, item.yOffset, item.frameDepth, item.placeInsideRoom);

        const newItem: DoorWindowItem = {
            id: item.id,
            type: item.type,
            mesh: mesh,
            wall: item.wall,
            position: item.position,
            width: item.width,
            height: item.height,
            frameWidth: item.frameWidth,
            frameDepth: item.frameDepth,
            roomId: item.roomId,
            yOffset: item.yOffset,
            enableVerticalDrag: item.enableVerticalDrag,
            placeInsideRoom: item.placeInsideRoom,
        };

        this.items.set(item.id, newItem);
    }

    private updateItemPositionUI(item: DoorWindowItem): void {
        if (this.onDoorWindowPositionChangedCallback) {
            this.onDoorWindowPositionChangedCallback(item);
        }
    }

    private highlightItem(item: DoorWindowItem, highlight: boolean): void {
        if (highlight) {
            const highlightMaterial = new StandardMaterial("highlight", this.scene);
            highlightMaterial.emissiveColor = new Color3(0.5, 0.5, 0);
            item.mesh.material = highlightMaterial;
        } else {
            item.mesh.material = this.materials.get(item.type)??new StandardMaterial("defaultMaterial", this.scene);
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

    private createItemFrame(mainMesh: Mesh, width: number, height: number, type: 'door' | 'window' | 'frame' | 'tv', frameWidth: ElementBorderThickness, frameDepth = 3.0): void {
        const frameMaterial = new StandardMaterial(`${type}Frame`, this.scene);
        frameMaterial.diffuseColor = this.frameColors.get(type) ?? new Color3(0.8, 0.8, 0.8);
        frameMaterial.emissiveColor = new Color3(0.1, 0.1, 0.1);

        if (frameWidth.top > 0) {
            const topFrame = MeshBuilder.CreateBox(`${type}_topFrame_${Date.now()}`, {
                width: width + frameWidth.left + frameWidth.right,
                height: frameWidth.top,
                depth: frameDepth
            }, this.scene);
            topFrame.material = frameMaterial;
            topFrame.position = new Vector3((frameWidth.left - frameWidth.right) / 2, height / 2 + frameWidth.top / 2, 0);
            topFrame.parent = mainMesh;
        }

        if (frameWidth.right > 0) {
            const leftFrame = MeshBuilder.CreateBox(`${type}_leftFrame_${Date.now()}`, {
                width: frameWidth.right,
                height: height,
                depth: frameDepth
            }, this.scene);
            leftFrame.material = frameMaterial;
            leftFrame.position = new Vector3(-width / 2 - frameWidth.right / 2, 0, 0);
            leftFrame.parent = mainMesh;
        }

        if (frameWidth.left > 0) {
            const rightFrame = MeshBuilder.CreateBox(`${type}_rightFrame_${Date.now()}`, {
                width: frameWidth.left,
                height: height,
                depth: frameDepth
            }, this.scene);
            rightFrame.material = frameMaterial;
            rightFrame.position = new Vector3(width / 2 + frameWidth.left / 2, 0, 0);
            rightFrame.parent = mainMesh;
        }

        if (frameWidth.bottom > 0) {
            const bottomFrame = MeshBuilder.CreateBox(`${type}_bottomFrame_${Date.now()}`, {
                width: width + frameWidth.left + frameWidth.right,
                height: frameWidth.bottom,
                depth: frameDepth
            }, this.scene);
            bottomFrame.material = frameMaterial;
            bottomFrame.position = new Vector3((frameWidth.left - frameWidth.right) / 2, -height / 2 - frameWidth.bottom / 2, 0);
            bottomFrame.parent = mainMesh;
        }
    }

    public dispose(): void {
        this.items.forEach(item => item.mesh.dispose());
        this.items.clear();
        this.materials.forEach(mat => mat.dispose());
    }
}