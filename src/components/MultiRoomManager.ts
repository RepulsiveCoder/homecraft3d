import { Scene, Vector3, Mesh, Color3, StandardMaterial } from "@babylonjs/core";
import { Room } from "./Room";
import type { RoomDimensions } from "./Room";

export interface RoomConfiguration {
    id: string;
    name: string;
    dimensions: RoomDimensions;
    position: Vector3;
    connections: RoomConnection[];
}

export interface RoomConnection {
    targetRoomId: string;
    direction: 'north' | 'south' | 'east' | 'west';
    doorWidth: number;
    doorPosition: number; // Position along the wall (0-1)
}

export interface RoomInstance {
    id: string;
    name: string;
    room: Room;
    position: Vector3;
    connections: RoomConnection[];
    isActive: boolean;
}

export class MultiRoomManager {
    private scene: Scene;
    private rooms: Map<string, RoomInstance> = new Map();
    private activeRoomId: string | null = null;
    private doorMeshes: Mesh[] = [];
    private onActiveRoomSelectionCallback: ((item: RoomInstance, moveCamera?: boolean) => void) | null = null;

    constructor(scene: Scene) {
        this.scene = scene;
    }

    public setOnActiveRoomSelectionCallback(callback: (item: RoomInstance, moveCamera?: boolean) => void): void {
        this.onActiveRoomSelectionCallback = callback;
    }

    public createRoom(
        name: string,
        dimensions: RoomDimensions,
        position: Vector3 = Vector3.Zero(),
        setAsActive: boolean = true,
        id?: string
    ): string {
        id = id || this.generateRoomId();

        const room = new Room(this.scene, dimensions);

        const roomInstance: RoomInstance = {
            id,
            name,
            room,
            position: position.clone(),
            connections: [],
            isActive: setAsActive
        };

        // Position the room in the world
        this.positionRoom(roomInstance);

        this.rooms.set(id, roomInstance);

        if (setAsActive || this.activeRoomId === null) {
            this.setActiveRoom(id);
        }

        return id;
    }

    public addAdjacentRoom(
        fromRoomId: string,
        direction: 'north' | 'south' | 'east' | 'west',
        name: string,
        dimensions: RoomDimensions,
        doorWidth: number = 3,
        doorPosition: number = 0.5
    ): string | null {
        const fromRoom = this.rooms.get(fromRoomId);
        if (!fromRoom) return null;

        // Calculate position for the new room based on direction
        const newPosition = this.calculateAdjacentPosition(fromRoom, direction, dimensions);

        // Create the new room
        const newRoomId = this.createRoom(name, dimensions, newPosition, false);

        // Create connections between rooms
        this.createConnection(fromRoomId, newRoomId, direction, doorWidth, doorPosition);

        return newRoomId;
    }

    public setActiveRoom(roomId: string, moveCamera: boolean = true): boolean {
        const room = this.rooms.get(roomId);
        if (!room) return false;

        this.rooms.forEach(r => {
            this.setRoomVisibility(r, room.id === r.id);
        });

        room.isActive = true;
        this.activeRoomId = roomId;

        // this.setRoomVisibility(room, false);
        if (this.onActiveRoomSelectionCallback) {
            this.onActiveRoomSelectionCallback(room, moveCamera);
        }

        return true;
    }

    public getActiveRoom(): RoomInstance | null {
        if (!this.activeRoomId) return null;
        return this.rooms.get(this.activeRoomId) || null;
    }

    public getAllRooms(): RoomInstance[] {
        return Array.from(this.rooms.values());
    }

    public getRoomBounds(roomId: string): { minX: number; maxX: number; minZ: number; maxZ: number } | null {
        const room = this.rooms.get(roomId);
        if (!room) return null;

        const localBounds = room.room.getBounds();
        return {
            minX: localBounds.minX + room.position.x,
            maxX: localBounds.maxX + room.position.x,
            minZ: localBounds.minZ + room.position.z,
            maxZ: localBounds.maxZ + room.position.z
        };
    }

    public getActiveRoomBounds(): { minX: number; maxX: number; minZ: number; maxZ: number } | null {
        if (!this.activeRoomId) return null;
        return this.getRoomBounds(this.activeRoomId);
    }

    public repositionRoom(roomId: string, newX: number, newZ: number): boolean {
        const room = this.rooms.get(roomId);
        if (!room) return false;
        console.log(`Repositioning room ${roomId} to (${newX}, ${newZ})`);

        // Calculate the difference in position
        const oldPosition = room.position.clone();
        const newPosition = new Vector3(newX, room.position.y, newZ);
        const deltaPosition = newPosition.subtract(oldPosition);

        console.log(`oldPosition: ${oldPosition.toString()}, newPosition: ${newPosition.toString()}, Delta position: ${deltaPosition.toString()}`);

        // Update room instance position
        room.position = newPosition;

        // Update all meshes (floor and walls) positions
        const floor = room.room.getFloor();
        const walls = room.room.getWalls();

        if (floor) {
            floor.position = floor.position.add(deltaPosition);
        }

        walls.forEach(wall => {
            wall.position = wall.position.add(deltaPosition);
        });

        return true;
    }

    public removeRoom(roomId: string): boolean {
        const room = this.rooms.get(roomId);
        if (!room) return false;

        // Remove connections to this room
        this.rooms.forEach(otherRoom => {
            otherRoom.connections = otherRoom.connections.filter(conn => conn.targetRoomId !== roomId);
        });

        // Dispose room resources
        room.room.dispose();

        // Remove from map
        this.rooms.delete(roomId);

        // If this was the active room, activate another room
        if (this.activeRoomId === roomId) {
            this.activeRoomId = null;
            const remainingRooms = Array.from(this.rooms.keys());
            if (remainingRooms.length > 0) {
                this.setActiveRoom(remainingRooms[0]);
            }
        }

        return true;
    }

    private positionRoom(roomInstance: RoomInstance): void {
        const floor = roomInstance.room.getFloor();
        const walls = roomInstance.room.getWalls();

        if (floor) {
            floor.position = floor.position.add(roomInstance.position);
        }

        walls.forEach(wall => {
            wall.position = wall.position.add(roomInstance.position);
        });
    }

    private setRoomVisibility(roomInstance: RoomInstance, visible: boolean): void {
        const floor = roomInstance.room.getFloor();
        const walls = roomInstance.room.getWalls();

        const alpha = visible ? 0.4 : 0.1;

        (floor!.material as StandardMaterial).diffuseColor = visible ? new Color3(0.8, 1, 0.7) : new Color3(0.8, 0.8, 0.7);

        walls.forEach(wall => {
            wall.material!.alpha = alpha;
        });
    }

    private calculateAdjacentPosition(
        fromRoom: RoomInstance,
        direction: 'north' | 'south' | 'east' | 'west',
        newRoomDimensions: RoomDimensions
    ): Vector3 {
        const fromDimensions = fromRoom.room.getDimensions();
        const fromPos = fromRoom.position;

        switch (direction) {
            case 'north': // +Z direction
                return new Vector3(
                    fromPos.x,
                    fromPos.y,
                    fromPos.z + fromDimensions.depth/2 + newRoomDimensions.depth/2
                );
            case 'south': // -Z direction
                return new Vector3(
                    fromPos.x,
                    fromPos.y,
                    fromPos.z - fromDimensions.depth/2 - newRoomDimensions.depth/2
                );
            case 'east': // +X direction
                return new Vector3(
                    fromPos.x + fromDimensions.width/2 + newRoomDimensions.width/2,
                    fromPos.y,
                    fromPos.z
                );
            case 'west': // -X direction
                return new Vector3(
                    fromPos.x - fromDimensions.width/2 - newRoomDimensions.width/2,
                    fromPos.y,
                    fromPos.z
                );
            default:
                return fromPos.clone();
        }
    }

    private createConnection(
        fromRoomId: string,
        toRoomId: string,
        direction: 'north' | 'south' | 'east' | 'west',
        doorWidth: number,
        doorPosition: number
    ): void {
        const fromRoom = this.rooms.get(fromRoomId);
        const toRoom = this.rooms.get(toRoomId);

        if (!fromRoom || !toRoom) return;

        // Create connection from first room to second
        fromRoom.connections.push({
            targetRoomId: toRoomId,
            direction,
            doorWidth,
            doorPosition
        });

        // Create reverse connection
        const reverseDirection = this.getReverseDirection(direction);
        toRoom.connections.push({
            targetRoomId: fromRoomId,
            direction: reverseDirection,
            doorWidth,
            doorPosition
        });

        // Create door opening (remove wall section)
        this.createDoorOpening(fromRoom, direction, doorWidth, doorPosition);
        this.createDoorOpening(toRoom, reverseDirection, doorWidth, doorPosition);
    }

    private getReverseDirection(direction: 'north' | 'south' | 'east' | 'west'): 'north' | 'south' | 'east' | 'west' {
        const reverseMap = {
            'north': 'south' as const,
            'south': 'north' as const,
            'east': 'west' as const,
            'west': 'east' as const
        };
        return reverseMap[direction];
    }

    private createDoorOpening(
        roomInstance: RoomInstance,
        direction: 'north' | 'south' | 'east' | 'west',
        _doorWidth: number,
        _doorPosition: number
    ): void {
        // This would involve modifying the wall mesh to create an opening
        // For now, we'll just mark the connection - the wall creation in Room.ts
        // would need to be modified to support door openings
        console.log(`Creating door opening in room ${roomInstance.id} on ${direction} side`);
    }

    private generateRoomId(): string {
        return `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    public dispose(): void {
        this.rooms.forEach(room => room.room.dispose());
        this.rooms.clear();
        this.doorMeshes.forEach(mesh => mesh.dispose());
        this.doorMeshes = [];
        this.activeRoomId = null;
    }
}