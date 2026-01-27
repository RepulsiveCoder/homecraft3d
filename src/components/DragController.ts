import { Scene, Vector3, PickingInfo, PointerEventTypes, ActionManager, ExecuteCodeAction, AbstractMesh } from "@babylonjs/core";
import { FurnitureManager } from "../furniture/FurnitureManager";
import type { FurnitureItem } from "../furniture/FurnitureManager";
import type { DoorWindowManager } from "./DoorWindowManager";

export class DragController {
    private scene: Scene;
    private furnitureManager: FurnitureManager;
    private doorWindowManager: DoorWindowManager;
    private canvas: HTMLCanvasElement;
    private isDragging: boolean = false;
    private draggedItem: FurnitureItem | null = null;
    private dragOffset: Vector3 = Vector3.Zero();
    private roomBounds: { minX: number; maxX: number; minZ: number; maxZ: number } = { minX: -10, maxX: 10, minZ: -7.5, maxZ: 7.5 };
    private onDragStartCallback: ((item: FurnitureItem) => void) | null = null;
    private onDragEndCallback: ((item: FurnitureItem) => void) | null = null;
    private onDragMoveCallback: ((item: FurnitureItem) => void) | null = null;
    private lastNonCollidingPosition: Vector3 | null = null;

    constructor(scene: Scene, furnitureManager: FurnitureManager, doorWindowManager: DoorWindowManager, canvas: HTMLCanvasElement) {
        this.scene = scene;
        this.furnitureManager = furnitureManager;
        this.doorWindowManager = doorWindowManager;
        this.canvas = canvas;

        this.setupDragControls();
    }

    public setOnDragStartCallback(callback: (item: FurnitureItem) => void): void {
        this.onDragStartCallback = callback;
    }

    public setOnDragEndCallback(callback: (item: FurnitureItem) => void): void {
        this.onDragEndCallback = callback;
    }

    public setOnDragMoveCallback(callback: (item: FurnitureItem) => void): void {
        this.onDragMoveCallback = callback;
    }

    private setupDragControls(): void {
        // Set up pointer events
        this.scene.onPointerObservable.add((pointerInfo) => {
            switch (pointerInfo.type) {
                case PointerEventTypes.POINTERDOWN:
                    this.onPointerDown(pointerInfo.pickInfo);
                    break;
                case PointerEventTypes.POINTERMOVE:
                    this.onPointerMove(pointerInfo.pickInfo);
                    break;
                case PointerEventTypes.POINTERUP:
                    this.onPointerUp();
                    break;
            }
        });

        // Set up action managers for furniture items
        this.setupFurnitureActions();
    }

    private setupFurnitureActions(): void {
        const furnitureItems = this.furnitureManager.getAllFurniture();

        furnitureItems.forEach(item => {
            // Skip template items that are not enabled
            if (!item.mesh.isEnabled()) return;

            if (item.mesh.actionManager) {
                item.mesh.actionManager.dispose();
            }

            item.mesh.actionManager = new ActionManager(this.scene);

            // Click to select
            item.mesh.actionManager.registerAction(new ExecuteCodeAction(ActionManager.OnPickTrigger, () => {
                this.selectFurniture(item);
            }));
        });
    }

    public setupFurnitureAction(item: FurnitureItem): void {
        // Set up action manager for a single furniture item
        if (item.mesh.actionManager) {
            item.mesh.actionManager.dispose();
        }

        item.mesh.actionManager = new ActionManager(this.scene);

        // Click to select
        item.mesh.actionManager.registerAction(new ExecuteCodeAction(ActionManager.OnPickTrigger, () => {
            this.selectFurniture(item);
        }));
    }

    private onPointerDown(pickInfo: PickingInfo | null): void {
        if (!pickInfo?.hit || !pickInfo.pickedMesh) {
            console.log('No mesh picked');
            return;
        }

        const pickedMesh = pickInfo.pickedMesh;
        const furnitureItem = this.getFurnitureItemByMesh(pickedMesh);

        if (furnitureItem) {
            this.startDragging(furnitureItem, pickInfo.pickedPoint!);
        } else {
            this.furnitureManager.deselectFurniture();
        }
    }

    private onPointerMove(_pickInfo: PickingInfo | null): void {
        if (!this.isDragging || !this.draggedItem) return;

        // Project mouse position onto floor plane (Y=0) for movement
        const camera = this.scene.activeCamera!;
        const ray = this.scene.createPickingRay(
            this.scene.pointerX,
            this.scene.pointerY,
            null,
            camera
        );

        // Calculate intersection with floor plane (y = 0)
        const floorY = 0;
        const rayDirection = ray.direction;
        const rayOrigin = ray.origin;

        // Ray equation: point = origin + t * direction
        // For floor intersection: rayOrigin.y + t * rayDirection.y = floorY
        const t = (floorY - rayOrigin.y) / rayDirection.y;

        if (t > 0) { // Only if intersection is in front of camera
            const intersectionPoint = rayOrigin.add(rayDirection.scale(t));

            // Apply the drag offset and update position
            const newPosition = intersectionPoint.add(this.dragOffset);
            newPosition.y = this.draggedItem.mesh.position.y; // Keep original height

            // Apply room boundary constraints
            const constrainedPosition = this.constrainToRoom(newPosition);
            this.draggedItem.mesh.position = constrainedPosition;

            // Check for collision/bounds and update visual feedback
            this.checkAndHandleRoomBounds();
            const collision = this.furnitureManager.checkCollision(this.draggedItem, true);
            if (!collision) {
                this.lastNonCollidingPosition = this.draggedItem.mesh.position.clone();
            }
        }

        if (this.onDragMoveCallback) {
            this.onDragMoveCallback(this.draggedItem);
        }
    }

    private onPointerUp(): void {
        if (this.isDragging && this.draggedItem) {
            this.stopDragging();
        }
    }

    private startDragging(item: FurnitureItem, pickPoint: Vector3): void {
        this.isDragging = true;
        this.draggedItem = item;

        // Calculate offset from picked point to furniture center on floor plane
        const furnitureFloorPos = new Vector3(item.mesh.position.x, 0, item.mesh.position.z);
        const pickFloorPos = new Vector3(pickPoint.x, 0, pickPoint.z);
        this.dragOffset = furnitureFloorPos.subtract(pickFloorPos);

        // Disable camera controls while dragging
        this.scene.activeCamera!.detachControl();

        // Select the furniture
        this.furnitureManager.selectFurniture(item.id);

        const collision = this.furnitureManager.checkCollision(this.draggedItem, true);
        if (!collision) {
            this.lastNonCollidingPosition =  this.draggedItem.mesh.position.clone();
        }

        if (this.onDragStartCallback) {
            this.onDragStartCallback(item);
        }
    }

    private stopDragging(): void {
        if (this.draggedItem) {
            // Re-enable camera controls
            this.scene.activeCamera!.attachControl(this.canvas);

            const collision = this.furnitureManager.checkCollision(this.draggedItem, false);
            if (collision && this.lastNonCollidingPosition) {
                this.draggedItem.mesh.position = this.lastNonCollidingPosition.clone();
                this.furnitureManager.highlightCollision(this.draggedItem, false);
            }

            if (this.onDragEndCallback) {
                this.onDragEndCallback(this.draggedItem);
            }

            this.isDragging = false;
            this.draggedItem = null;
            this.dragOffset = Vector3.Zero();
            this.lastNonCollidingPosition = null;
        }
    }

    private selectFurniture(item: FurnitureItem): void {
        this.furnitureManager.deselectFurniture();
        this.furnitureManager.selectFurniture(item.id);

        console.log('Furniture item clicked:', item.name);
        if (item.room) {
            const localBounds = item.room.room.getBounds();
            this.updateRoomBounds({
                minX: localBounds.minX + item.room.position.x,
                maxX: localBounds.maxX + item.room.position.x,
                minZ: localBounds.minZ + item.room.position.z,
                maxZ: localBounds.maxZ + item.room.position.z
            });

            console.log('Updated room bounds for selected furniture:', this.roomBounds);
            // this.updateRoomBounds(item.room);
        }
    }

    private getFurnitureItemByMesh(mesh: AbstractMesh): FurnitureItem | null {
        const allFurniture = this.furnitureManager.getAllFurniture();
        console.log('Looking for mesh:', mesh.name, 'in', allFurniture.length, 'furniture items');

        for (const item of allFurniture) {
            // console.log('Checking against:', item.mesh.name, item.mesh === mesh);
            if (item.mesh === mesh) {
                return item;
            }
            // Also check by name in case of cloning issues
            if (item.mesh.name === mesh.name) {
                return item;
            }
            // Check if the mesh is a child of the furniture mesh
            if (mesh.parent && mesh.parent === item.mesh) {
                return item;
            }
        }

        const selectedDoorWindow = this.doorWindowManager.getSelectedItem();
        if (selectedDoorWindow && selectedDoorWindow.mesh !== mesh) {
            this.doorWindowManager.deselectDoorWindow();
        }

        return null;
    }

    private checkAndHandleRoomBounds(): void | boolean {
        if (!this.draggedItem) return;

        const isColliding = this.furnitureManager.checkRoomBounds(this.draggedItem, this.roomBounds);

        if (isColliding) {
            console.warn("Furniture is outside room bounds!");
        }
    }

    private constrainToRoom(position: Vector3): Vector3 {
        if (!this.draggedItem) return position;

        const bounds = this.draggedItem.bounds;
        const width = bounds.width * this.draggedItem.mesh.scaling.x;
        const depth = bounds.depth * this.draggedItem.mesh.scaling.z;
        const rotationY = Math.floor(Math.abs(this.draggedItem.mesh.rotation.y * (180 / Math.PI)) % 360);
        const rotationAngle = (rotationY === 90 || rotationY === 270) ? 90 : ((rotationY === 45 || rotationY === 225) ? 45 : 0);
        const halfWidth = rotationAngle === 90 ? depth / 2 : (rotationAngle === 45 ? (width + depth) * 0.85090352453 / 2 : width / 2);
        const halfDepth = rotationAngle === 90 ? width / 2 : (rotationAngle === 45 ? (width + depth) * 0.85090352453 / 2 : depth / 2);
        console.log('rotationY: ', rotationY, 'rotationAngle: ', rotationAngle, 'Item: ', this.draggedItem.name);

        let xAngleBound = 0;
        let zAngleBound = 0;

        if (['Chair', 'Sofa', 'Divan'].includes(this.draggedItem.name)) {
            if (bounds.backrestAngle) {
                const angleBound = (bounds.seatHeight ?? 0) * Math.sin(bounds.backrestAngle * Math.PI / 180) - ((bounds.backrestThickness??0) / 2);
                if (rotationY == 0 || rotationY == 180) {
                    zAngleBound = angleBound;
                } else if (rotationY == 90 || rotationY == 270) {
                    xAngleBound = angleBound;
                }
            }
        }

        // Constrain position to keep furniture completely within room bounds
        const constrainedX = Math.max(
            this.roomBounds.minX + halfWidth - xAngleBound,
            Math.min(this.roomBounds.maxX - halfWidth + xAngleBound, position.x)
        );

        const constrainedZ = Math.max(
            this.roomBounds.minZ + halfDepth - zAngleBound,
            Math.min(this.roomBounds.maxZ - halfDepth + zAngleBound, position.z)
        );

        return new Vector3(constrainedX, position.y, constrainedZ);
    }

    public rotateFurniture(item: FurnitureItem, angle: number): void {
        item.mesh.rotation.y += angle;
    }

    public scaleFurniture(item: FurnitureItem, scaleFactor: number): void {
        const newScale = item.mesh.scaling.scale(scaleFactor);

        // Prevent scaling too small or too large
        if (newScale.x > 0.1 && newScale.x < 3) {
            item.mesh.scaling = newScale;

            // Update bounds
            item.bounds.width *= scaleFactor;
            item.bounds.height *= scaleFactor;
            item.bounds.depth *= scaleFactor;
        }
    }

    public resetFurnitureTransform(item: FurnitureItem): void {
        item.mesh.position = item.originalPosition.clone();
        item.mesh.rotation = item.originalRotation.clone();
        item.mesh.scaling = item.originalScaling.clone();
    }

    public updateRoomBounds(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): void {
        this.roomBounds = bounds;
        console.log('Room bounds updated:', bounds);

        // If we're currently dragging, apply the new constraints
        if (this.draggedItem) {
            const constrainedPosition = this.constrainToRoom(this.draggedItem.mesh.position);
            this.draggedItem.mesh.position = constrainedPosition;
            this.checkAndHandleRoomBounds();
        }
    }

    public dispose(): void {
        this.isDragging = false;
        this.draggedItem = null;
    }
}