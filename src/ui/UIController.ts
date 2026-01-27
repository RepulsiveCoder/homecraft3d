import type { RoomDimensions } from "../components/Room";
import { FurnitureManager, type FurnitureItem } from "../furniture/FurnitureManager";
import { ArcRotateCamera, Vector3 } from "@babylonjs/core";
import { MultiRoomManager, type RoomInstance } from "../components/MultiRoomManager";
import { DoorWindowManager, ElementBorderThickness, type DoorWindowItem } from "../components/DoorWindowManager";
import Swal from 'sweetalert2';

export interface RoomConfiguration {
    camera: {
        alpha: number;
        beta: number;
        radius: number;
    };
    activeRoomId: string | null;
    rooms: Array<{
        id: string;
        name: string;
        room: {
            dimensions: RoomDimensions;
            floor: Vector3 | undefined;
            walls: Vector3[];
        };
        position: Vector3;
    }>;
    furniture: Array<{
        id: string;
        name: string;
        room_id?: string | null;
        roomId?: string | null;
        position: { x: number; y: number; z: number };
        rotation: { x: number; y: number; z: number };
        scaling: { x: number; y: number; z: number };
        dimensions: { width: number; depth: number; height: number };
    }>;
    wallElements?: Array<{
        id: string;
        type: 'door' | 'window' | 'frame' | 'tv';
        roomId: string;
        wall: 'north' | 'south' | 'east' | 'west';
        width: number;
        height: number;
        position: number;
        yOffset?: number;
        enableVerticalDrag?: boolean;
        frameWidth?: ElementBorderThickness;
        frameDepth?: number;
        placeInsideRoom?: boolean;
    }>;
}

export class UIController {
    // private room: Room;
    private furnitureManager: FurnitureManager;
    private multiRoomManager: MultiRoomManager;
    private doorWindowManager: DoorWindowManager | null = null;
    private onRoomChangeCallback: ((dimensions: RoomDimensions) => void) | null = null;
    private previousNumericDirection: number = 0;
    private currentNumericDirection: number = 0;
    private directionArrows = ['⬆', '➡', '⬇', '⬅'];
    private cameraController: ArcRotateCamera;

    constructor(multiRoomManager: MultiRoomManager, furnitureManager: FurnitureManager, cameraController: ArcRotateCamera) {
        this.multiRoomManager = multiRoomManager;
        this.furnitureManager = furnitureManager;
        this.cameraController = cameraController;
        this.createUI();
        this.setupEventListeners();
    }

    public setMultiRoomManager(multiRoomManager: MultiRoomManager): void {
        this.multiRoomManager = multiRoomManager;
        this.updateRoomInfo();
    }

    public setDoorWindowManager(doorWindowManager: DoorWindowManager): void {
        this.doorWindowManager = doorWindowManager;
    }

    private openCloseDirectionPopup(action: 'open' | 'close' | 'toggle' = 'toggle'): void {
        const popup = document.getElementById('add-new-room-direction-popup');
        if (popup) {
            popup.style.display = action === 'toggle' ? (popup.style.display === 'block' ? 'none' : 'block') : (action === 'open' ? 'block' : 'none');
        }
    }

    private createUI(): void {
        const uiContainer = document.createElement('div');
        uiContainer.id = 'ui-container';
        uiContainer.innerHTML = `
            <div class="control-panel">
                <h2>HomeCraft 3D</h2>
                <div class="section" id="room-list-container">
                    <h3>Home <span id="room-count" style="float: right;">Total Rooms: 1</span></h3>
                    <div class="room-info">
                        <div id="current-room-info">Current: Main Room</div>
                    </div>
                    <div class="multi-room-controls">
                        <div class="room-list" id="room-list">
                            <!-- Room list will be populated here -->
                        </div>
                    </div>
                </div>
                <div class="section">
                    <h3>Current Room Details</h3>
                    <div class="input-group">
                        <label for="room-title">Room Title:</label>
                        <input type="text" id="room-title" placeholder="Enter room name" maxlength="50">
                    </div>
                    <div class="coordinate-group">
                        <label>Position (X, Y):</label>
                        <div class="coordinate-inputs">
                            <input type="number" id="room-x" placeholder="X" step="1" min="-1000" max="1000">
                            <input type="number" id="room-y" placeholder="Y" step="1" min="-1000" max="1000">
                        </div>
                    </div>
                    <div class="input-group">
                        <button id="save-room-details" class="save-room-btn">💾 Update Room</button>
                        <button id="add-new-room" class="save-room-btn" style="position: relative">
                            ➕ Add New Room
                            <div class="add-new-room-direction-popup" id="add-new-room-direction-popup" style="display: none;">
                                <a id="add-room-north" class="direction-btn" title="Add room to the North">
                                    <span id="add-room-north-arrow">${this.directionArrows[(0 + this.currentNumericDirection) % 4]}</span>
                                    North
                                </a>
                                <a id="add-room-south" class="direction-btn" title="Add room to the South">
                                    <span id="add-room-south-arrow">${this.directionArrows[(2 + this.currentNumericDirection) % 4]}</span>
                                    South
                                </a>
                                <a id="add-room-east" class="direction-btn" title="Add room to the East">
                                    <span id="add-room-east-arrow">${this.directionArrows[(1 + this.currentNumericDirection) % 4]}</span>
                                    East
                                </a>
                                <a id="add-room-west" class="direction-btn" title="Add room to the West">
                                    <span id="add-room-west-arrow">${this.directionArrows[(3 + this.currentNumericDirection) % 4]}</span>
                                    West
                                </a>
                            </div>
                        </button>
                    </div>
                </div>

                <div class="section">
                    <h3>Room Dimensions (Centemeter)</h3>
                    <div class="input-group">
                        <label for="room-width">Length:</label>
                        <input type="range" id="room-width" min="12" max="600" value="144" step="1">
                        <span id="width-value">144</span>unit
                    </div>
                    <div class="input-group">
                        <label for="room-depth">Width:</label>
                        <input type="range" id="room-depth" min="12" max="600" value="120" step="1">
                        <span id="depth-value">120</span>unit
                    </div>
                    <div class="input-group">
                        <label for="room-height">Height:</label>
                        <input type="range" id="room-height" min="12" max="240" value="72" step="1">
                        <span id="height-value">72</span>unit
                    </div>
                </div>

                <div class="section">
                    <h3>Doors, Windows, Frames, TVs</h3>
                    <div class="door-window-controls">
                        <div class="wall-selection">
                            <label for="wall-select">Wall:</label>
                            <select id="wall-select">
                                <option value="north">North</option>
                                <option value="south">South</option>
                                <option value="east">East</option>
                                <option value="west">West</option>
                            </select>
                        </div>
                        <div class="dw-buttons">
                            <button id="add-door" class="dw-btn">🚪 Add Door</button>
                            <button id="add-window" class="dw-btn">🪟 Add Window</button>
                            <button id="add-frame" class="dw-btn">🖼 Add Frame</button>
                            <button id="add-tv" class="dw-btn">📺 Add TV</button>
                        </div>
                        <div class="dw-info">
                            <small>Drag doors/windows along walls to reposition</small>
                        </div>
                    </div>
                </div>

                <div class="section">
                    <h3>Add Furniture to Current Room</h3>
                    <div class="furniture-buttons">
                        <button id="add-chair" class="furniture-btn">Add Chair</button>
                        <button id="add-table" class="furniture-btn">Add Table</button>
                        <button id="add-bed-single" class="furniture-btn">Add Single Bed</button>
                        <button id="add-bed-double" class="furniture-btn">Add Double Bed</button>
                        <button id="add-bed-king-size" class="furniture-btn">Add King Size Bed</button>
                        <button id="add-bookshelf" class="furniture-btn">Add Bookshelf</button>
                        <button id="add-sofa" class="furniture-btn">Add Sofa</button>
                        <button id="add-divan" class="furniture-btn">Add Divan</button>
                        <button id="add-almirah" class="furniture-btn">Add Almirah</button>
                        <button id="add-almirah-3-door" class="furniture-btn">Add Almirah 3 Door</button>
                    </div>
                </div>

                <div class="section">
                    <h3>Selected Item</h3>
                    <div id="selected-info">No furniture, door/window selected</div>
                    <div class="transform-controls" id="transform-controls" style="display: none;">
                        <button id="rotate-left" class="transform-controls-rotations-and-scale">↶ Rotate Left</button>
                        <button id="rotate-right" class="transform-controls-rotations-and-scale">Rotate Right ↷</button>
                        <button id="scale-up" class="transform-controls-rotations-and-scale">⬆ Scale Up</button>
                        <button id="scale-down" class="transform-controls-rotations-and-scale">⬇ Scale Down</button>
                        <button id="delete-furniture">🗑 Delete</button>
                        </div>
                        <div id="dimension-controls" style="display: none;">
                        <h4 id="position-label">Position (X, Y) (unit):</h4>
                        <div class="position-input-controls">
                            <input type="number" id="furniture-x" placeholder="X" />
                            <input type="number" id="furniture-y" placeholder="Y" />
                        </div>
                        <h4 id="dimension-label">Dimensions (Length, Width, Height) (unit):</h4>
                        <div class="dimension-input-controls">
                            <input type="number" id="furniture-width" placeholder="Length" />
                            <input type="number" id="furniture-depth" placeholder="Width" />
                            <input type="number" id="furniture-height" placeholder="Height" />
                        </div>
                        <div class="dimension-button-controls">
                            <button id="update-dimensions-btn">💾 Update</button>
                            <button id="reset-transform">↺ Reset</button>
                        </div>
                    </div>
                </div>

                <div class="section">
                    <h3>Save Home</h3>
                    <div class="room-config-controls">
                        <button id="save-config">💾 Save Home</button>
                        <button id="load-config">📁 Load Home</button>
                        <button id="reset-config">↺ Reset</button>
                        <input type="file" id="file-input" accept=".json" style="display: none;">
                    </div>
                </div>

                <div class="section">
                    <h3>Status</h3>
                    <div id="status-message">Ready</div>
                </div>
                <div class="footer">
                    Developed by <a href="https://repulsivecoder.pro" target="_blank" rel="noopener noreferrer">RepulsiveCoder</a>
                </div>
            </div>
        `;

        document.body.appendChild(uiContainer);
    }

    private setupEventListeners(): void {
        // Room dimension controls
        const widthSlider = document.getElementById('room-width') as HTMLInputElement;
        const heightSlider = document.getElementById('room-height') as HTMLInputElement;
        const depthSlider = document.getElementById('room-depth') as HTMLInputElement;

        const widthValue = document.getElementById('width-value')!;
        const heightValue = document.getElementById('height-value')!;
        const depthValue = document.getElementById('depth-value')!;

        widthSlider.addEventListener('input', () => {
            widthValue.textContent = widthSlider.value;
            this.updateRoomDimensions();
        });

        heightSlider.addEventListener('input', () => {
            heightValue.textContent = heightSlider.value;
            this.updateRoomDimensions();
        });

        depthSlider.addEventListener('input', () => {
            depthValue.textContent = depthSlider.value;
            this.updateRoomDimensions();
        });


        // Furniture buttons
        document.getElementById('add-chair')?.addEventListener('click', () => this.addFurniture('Chair'));
        document.getElementById('add-table')?.addEventListener('click', () => this.addFurniture('Table'));
        document.getElementById('add-bed-single')?.addEventListener('click', () => this.addFurniture('Single Bed'));
        document.getElementById('add-bed-double')?.addEventListener('click', () => this.addFurniture('Double Bed'));
        document.getElementById('add-bed-king-size')?.addEventListener('click', () => this.addFurniture('King Size Bed'));
        document.getElementById('add-bookshelf')?.addEventListener('click', () => this.addFurniture('Bookshelf'));
        document.getElementById('add-sofa')?.addEventListener('click', () => this.addFurniture('Sofa'));
        document.getElementById('add-divan')?.addEventListener('click', () => this.addFurniture('Divan'));
        document.getElementById('add-almirah')?.addEventListener('click', () => this.addFurniture('Almirah'));
        document.getElementById('add-almirah-3-door')?.addEventListener('click', () => this.addFurniture('Almirah 3 Door'));

        // Transform controls
        document.getElementById('rotate-left')?.addEventListener('click', () => this.rotateFurniture(-Math.PI / 4));
        document.getElementById('rotate-right')?.addEventListener('click', () => this.rotateFurniture(Math.PI / 4));
        document.getElementById('scale-up')?.addEventListener('click', () => this.scaleFurniture(1.1));
        document.getElementById('scale-down')?.addEventListener('click', () => this.scaleFurniture(0.9));
        document.getElementById('delete-furniture')?.addEventListener('click', () => this.deleteFurniture());
        document.getElementById('reset-transform')?.addEventListener('click', () => this.resetFurniture());
        document.getElementById('update-dimensions-btn')?.addEventListener('click', () => this.updateFurnitureDimensions());

        // Configuration controls
        document.getElementById('save-config')?.addEventListener('click', () => this.saveConfiguration());
        document.getElementById('load-config')?.addEventListener('click', () => this.loadConfiguration());
        document.getElementById('reset-config')?.addEventListener('click', () => this.resetRoom());

        const fileInput = document.getElementById('file-input') as HTMLInputElement;
        fileInput.addEventListener('change', (event) => this.handleFileLoad(event));

        // Room Details controls
        document.getElementById('save-room-details')?.addEventListener('click', () => this.saveRoomDetails());
        document.getElementById('add-new-room')?.addEventListener('click', () => this.openCloseDirectionPopup());
        document.getElementById('add-room-north')?.addEventListener('click', () => this.addAdjacentRoom('north'));
        document.getElementById('add-room-south')?.addEventListener('click', () => this.addAdjacentRoom('south'));
        document.getElementById('add-room-east')?.addEventListener('click', () => this.addAdjacentRoom('east'));
        document.getElementById('add-room-west')?.addEventListener('click', () => this.addAdjacentRoom('west'));

        // Door & Window controls
        document.getElementById('add-door')?.addEventListener('click', () => this.addWallElement('door'));
        document.getElementById('add-window')?.addEventListener('click', () => this.addWallElement('window'));
        document.getElementById('add-frame')?.addEventListener('click', () => this.addWallElement('frame'));
        document.getElementById('add-tv')?.addEventListener('click', () => this.addWallElement('tv'));

        window.addEventListener('click', (event) => {
            const target = event.target as HTMLElement;
            const popup = document.getElementById('add-new-room-direction-popup');
            const addRoomBtn = document.getElementById('add-new-room');

            if (popup && !popup.contains(target) && popup.style.display === 'block' && (target !== addRoomBtn )) {
                this.openCloseDirectionPopup('close');
            }
        });

        window.addEventListener('keydown', (event) => {
            if (event.key === 'r')  {
                return this.rotateFurniture(Math.PI / 4);
            }

            if (event.key === 'R')  {
                return this.rotateFurniture(-Math.PI / 4);
            }

            if (event.key === 'Delete' || event.key === 'Backspace') {
                if ((event.target as HTMLElement).tagName === 'INPUT' || (event.target as HTMLElement).tagName === 'TEXTAREA') {
                    return; // Ignore delete key when focused on input or textarea
                }
                return this.deleteFurniture();
            }
        });

        // Update room details when switching rooms
        this.updateRoomDetailsUI();
        this.updateRoomInfo();
    }

    public onCameraMove(camera: ArcRotateCamera): void {
        this.cameraController = camera;
        // Handle camera movement logic here
        const xAngle = ((((camera.alpha * (180 / Math.PI)) % 360) + 360) % 360);
        // const yAngle = ((((camera.beta * (180 / Math.PI)) % 360) + 360) % 360);
        // console.log('Camera alpha:', xAngle, 'Camera beta:', yAngle);
        const directionValues = ['North', 'West', 'South', 'East'];

        if (xAngle > 45 && xAngle < 135) {
            this.currentNumericDirection = 2;
        } else if (xAngle >= 135 && xAngle < 225) {
            this.currentNumericDirection = 3;
        } else if (xAngle >= 225 && xAngle < 315) {
            this.currentNumericDirection = 0;
        } else {
            this.currentNumericDirection = 1;
        }

        if (this.previousNumericDirection !== this.currentNumericDirection) {
            const nArrow = document.getElementById('add-room-north-arrow');
            const sArrow = document.getElementById('add-room-south-arrow');
            const eArrow = document.getElementById('add-room-east-arrow');
            const wArrow = document.getElementById('add-room-west-arrow');
            if (nArrow && sArrow && eArrow && wArrow) {
                nArrow.textContent = this.directionArrows[(0 + this.currentNumericDirection) % 4];
                sArrow.textContent = this.directionArrows[(2 + this.currentNumericDirection) % 4];
                eArrow.textContent = this.directionArrows[(1 + this.currentNumericDirection) % 4];
                wArrow.textContent = this.directionArrows[(3 + this.currentNumericDirection) % 4];
            }

            console.log(`Updated view direction from ${directionValues[this.previousNumericDirection]} to ${directionValues[this.currentNumericDirection]}`);

            this.previousNumericDirection = this.currentNumericDirection;
        }
    }

    private updateFurnitureDimensions(): void {
        const xInput = document.getElementById('furniture-x') as HTMLInputElement;
        const yInput = document.getElementById('furniture-y') as HTMLInputElement;
        const widthInput = document.getElementById('furniture-width') as HTMLInputElement;
        const depthInput = document.getElementById('furniture-depth') as HTMLInputElement;
        const heightInput = document.getElementById('furniture-height') as HTMLInputElement;
        const selected = this.furnitureManager.getSelectedFurniture();
        if (selected) {
            const newX = parseFloat(xInput.value);
            const newY = parseFloat(yInput.value);
            const newWidth = parseFloat(widthInput.value);
            const newDepth = parseFloat(depthInput.value);
            const newHeight = parseFloat(heightInput.value);

            if (!isNaN(newX) && !isNaN(newY) && (selected.mesh.position.x !== newX || selected.mesh.position.z !== newY)) {
                selected.mesh.position.x = newX;
                selected.mesh.position.z = newY;
            }

            if (newWidth > 0 && newDepth > 0 && newHeight > 0) {
                this.furnitureManager.updateDimensions({ width: newWidth, depth: newDepth, height: newHeight });
                this.updateStatus(`Updated dimensions of ${selected.name}`, 'success');
            }
        } else {
            const doorWindowSelected = this.doorWindowManager?.getSelectedItem();
            if (doorWindowSelected) {
                const newX = parseFloat(xInput.value);
                const newY = parseFloat(yInput.value);
                const newWidth = parseFloat(widthInput.value);
                const newHeight = parseFloat(heightInput.value);
                const oldX = doorWindowSelected.position;
                const oldY = doorWindowSelected.yOffset;
                doorWindowSelected.position = newX < 0.1 ? 0.1 : (newX > 0.9 ? 0.9 : newX);
                doorWindowSelected.yOffset = newY;
                if (newWidth > 0 && newHeight > 0 && (doorWindowSelected.width !== newWidth || doorWindowSelected.height !== newHeight)) {
                    doorWindowSelected.width = newWidth;
                    doorWindowSelected.height = newHeight;
                    this.doorWindowManager?.updateItemDimensions(doorWindowSelected);
                    this.updateStatus(`Updated dimensions of ${doorWindowSelected.type}`, 'success');
                }

                if (!isNaN(newX) && !isNaN(newY) && (oldX !== doorWindowSelected.position || oldY !== doorWindowSelected.yOffset)) {
                    this.doorWindowManager?.updateItemPosition(doorWindowSelected, true);
                    this.updateDoorWindowPositionOnUI(doorWindowSelected);
                }
            }
        }
    }

    public updateFurniturePositionOnUI(item: FurnitureItem): void {
        if (!item) return;
        const xInput = document.getElementById('furniture-x') as HTMLInputElement;
        const yInput = document.getElementById('furniture-y') as HTMLInputElement;
        if (xInput && yInput) {
            xInput.value = item.mesh.position.x.toFixed(2);
            yInput.value = item.mesh.position.z.toFixed(2);
        }
    }

    public updateDoorWindowPositionOnUI(item: DoorWindowItem): void {
        if (!item) return;
        const xInput = document.getElementById('furniture-x') as HTMLInputElement;
        const yInput = document.getElementById('furniture-y') as HTMLInputElement;
        if (xInput && yInput) {
            const position = this.doorWindowManager?.getItemPositionOnWall(item);
            xInput.value = position ? position.x.toFixed(2) : '0.00';
            yInput.value = position ? position.y.toFixed(2) : '0.00';
        }
    }

    private updateRoomDimensions(): void {
        const width = parseFloat((document.getElementById('room-width') as HTMLInputElement).value);
        const height = parseFloat((document.getElementById('room-height') as HTMLInputElement).value);
        const depth = parseFloat((document.getElementById('room-depth') as HTMLInputElement).value);

        const newDimensions: RoomDimensions = { width, height, depth };

        const activeRoom = this.multiRoomManager.getActiveRoom();
        if (activeRoom) {
            const position = activeRoom.position;
            const oldDimensions = activeRoom.room.getDimensions();
            if (oldDimensions.width !== newDimensions.width) {
                this.doorWindowManager?.getAllItems().forEach(item => {
                    if (item.roomId === activeRoom.id && (item.wall === 'east' || item.wall === 'west')) {
                        item.mesh.position.addInPlace(new Vector3((newDimensions.width - oldDimensions.width) / 2 * (item.wall === 'east' ? 1 : -1), 0, 0));
                    }
                });
            }
            if (oldDimensions.depth !== newDimensions.depth) {
                this.doorWindowManager?.getAllItems().forEach(item => {
                    if (item.roomId === activeRoom.id && (item.wall === 'north' || item.wall === 'south')) {
                        item.mesh.position.addInPlace(new Vector3(0, 0, (newDimensions.depth - oldDimensions.depth) / 2 * (item.wall === 'north' ? 1 : -1)));
                    }
                });
            }
            activeRoom.room.updateDimensions(newDimensions);
            activeRoom.position = new Vector3(0, 0, 0);
            this.multiRoomManager.repositionRoom(activeRoom.id, position.x, position.z);
        }

        if (this.onRoomChangeCallback) {
            this.onRoomChangeCallback(newDimensions);
        }
    }

    private addFurniture(type: string): void {
        const activeRoom = this.multiRoomManager.getActiveRoom();
        if (activeRoom) {
            const position = new Vector3(0, 1, 0);
            const item = this.furnitureManager.addFurnitureToRoom(type, position, activeRoom);

            if (item) {
                this.updateStatus(`Added ${type} to room`, 'success');
            } else {
                this.updateStatus(`Failed to add ${type}`, 'error');
            }
        }
    }

    private rotateFurniture(angle: number): void {
        const selected = this.furnitureManager.getSelectedFurniture();
        if (selected) {
            selected.mesh.rotation.y += angle;
            this.updateStatus(`Rotated ${selected.name}`, 'success');
        }
    }

    private scaleFurniture(factor: number): void {
        const selected = this.furnitureManager.getSelectedFurniture();
        if (selected) {
            const newScale = selected.mesh.scaling.scale(factor);
            if (newScale.x > 0.1 && newScale.x < 3) {
                selected.mesh.scaling = newScale;
                this.updateStatus(`Scaled ${selected.name}`, 'success');
            }
        }
    }

    private async deleteFurniture(): Promise<void> {
        const selected = this.furnitureManager.getSelectedFurniture();
        const selectedDoorWindow = this.doorWindowManager?.getSelectedItem();
        if (!selected && !selectedDoorWindow) {
            await Swal.fire({
                title: 'No Furniture or Door/Window Selected',
                text: 'Please select a piece of furniture or a door/window to delete.',
                icon: 'warning',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
            return;
        }

        const result = await Swal.fire({
            title: 'Delete Furniture or Door/Window?',
            text: `Are you sure you want to delete "${selected ? selected.name : selectedDoorWindow?.type}"? This action cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, Delete',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            customClass: {
                popup: 'swal-popup',
                confirmButton: 'swal-delete-btn'
            }
        });

        if (result.isConfirmed) {
            if (selected) {
                this.furnitureManager.removeFurniture(selected.id);
            } else if (selectedDoorWindow) {
                this.doorWindowManager?.removeItem(selectedDoorWindow.id);
            }
            this.updateSelectedInfo(null);

            await Swal.fire({
                title: 'Deleted!',
                text: `${selected ? selected.name : selectedDoorWindow?.type} has been removed.`,
                icon: 'success',
                timer: 1500,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                customClass: {
                    popup: 'swal-toast'
                }
            });
        }
    }

    private resetFurniture(): void {
        const selected = this.furnitureManager.getSelectedFurniture();
        if (selected) {
            const furnitureConfigs = this.furnitureManager.getFurnitureConfigs();
            // selected.mesh.position = selected.originalPosition.clone();
            selected.mesh.rotation = selected.originalRotation.clone();
            selected.mesh.scaling = selected.originalScaling.clone();
            const config = furnitureConfigs.find(cfg => cfg.name === selected!.name);
            if (config) {
                const dims = config.fallbackGeometry.dimensions;
                this.furnitureManager.updateDimensions({ ...dims });
            }

            this.updateStatus(`Reset ${selected.name}`, 'success');
        }
    }

    private async saveConfiguration(): Promise<void> {
        try {
            // Get room dimensions from active room if multi-room is available
            const config: RoomConfiguration = {
                camera: {
                    alpha: this.cameraController.alpha,
                    beta: this.cameraController.beta,
                    radius: this.cameraController.radius
                },
                activeRoomId: this.multiRoomManager.getActiveRoom()?.id || null,
                rooms: this.multiRoomManager.getAllRooms().map(room => ({
                    id: room.id,
                    name: room.name,
                    room: {
                        dimensions: room.room.getDimensions(),
                        floor: room.room.getFloor()?.position,
                        walls: room.room.getWalls().map(wall => wall.position)
                    },
                    position: room.position,
                })),
                furniture: this.furnitureManager.getAllFurniture()
                    .filter(item => item.mesh.isEnabled()) // Only save enabled furniture
                    .map(item => ({
                        id: item.id,
                        name: item.name,
                        roomId: item.room?.id || null,
                        position: {
                            x: item.mesh.position.x,
                            y: item.mesh.position.y,
                            z: item.mesh.position.z
                        },
                        rotation: {
                            x: item.mesh.rotation.x,
                            y: item.mesh.rotation.y,
                            z: item.mesh.rotation.z
                        },
                        dimensions: {
                            width: item.bounds.width,
                            depth: item.bounds.depth,
                            height: item.bounds.height
                        },
                        scaling: {
                            x: item.mesh.scaling.x,
                            y: item.mesh.scaling.y,
                            z: item.mesh.scaling.z
                        }
                    })),
                wallElements: this.doorWindowManager?.getAllItems().map(item => ({
                    id: item.id,
                    type: item.type,
                    roomId: item.roomId,
                    wall: item.wall,
                    width: item.width,
                    height: item.height,
                    position: item.position,
                    yOffset: item.yOffset,
                    enableVerticalDrag: item.enableVerticalDrag,
                    frameWidth: item.frameWidth,
                    frameDepth: item.frameDepth,
                    placeInsideRoom: item.placeInsideRoom
                })) || []
            };

            // Ask for filename
            const { value: filename, isConfirmed } = await Swal.fire({
                title: 'Save Room Configuration',
                text: 'Enter a name for your room configuration file:',
                input: 'text',
                inputValue: 'homecraft-config',
                showCancelButton: true,
                confirmButtonText: 'Save',
                cancelButtonText: 'Cancel',
                confirmButtonColor: '#4a9eff',
                cancelButtonColor: '#6c757d',
                inputValidator: (value) => {
                    if (!value || value.trim().length === 0) {
                        return 'Filename cannot be empty!';
                    }
                    if (!/^[a-zA-Z0-9_-]+$/.test(value.trim())) {
                        return 'Filename can only contain letters, numbers, hyphens, and underscores!';
                    }
                    return null;
                },
                customClass: {
                    popup: 'swal-popup',
                    input: 'swal-input'
                }
            });

            if (!isConfirmed || !filename) {
                return; // User cancelled
            }

            console.log('Saving Configuration:', config);

            // const cache = new Set();
            // const safeFn = (_key, val) => {
            //     if (val != null && typeof val == "object") {
            //         if (cache.has(val)) {
            //             return;
            //         }
            //         cache.add(val);
            //     }
            //     return val;
            // }

            const configJson = JSON.stringify(config, null, 2);

            const blob = new Blob([configJson], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = `${filename.trim()}.json`;
            a.click();

            URL.revokeObjectURL(url);

            await Swal.fire({
                title: 'Configuration Saved!',
                text: `Your room configuration has been saved as "${filename.trim()}.json"`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                customClass: {
                    popup: 'swal-toast'
                }
            });
        } catch (error: any) {
            console.error('Error saving configuration:', error);
            await Swal.fire({
                title: 'Save Failed',
                text: `An error occurred while saving the configuration: ${error.message}`,
                icon: 'error',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
        }
    }

    private async loadConfiguration(): Promise<void> {
        const result = await Swal.fire({
            title: 'Load Room Configuration',
            text: 'This will replace your current room setup. Are you sure you want to continue?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, Load Configuration',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#4a9eff',
            cancelButtonColor: '#6c757d',
            customClass: {
                popup: 'swal-popup'
            }
        });

        if (result.isConfirmed) {
            const fileInput = document.getElementById('file-input') as HTMLInputElement;
            fileInput.click();
        }
    }

    private async handleFileLoad(event: Event): Promise<void> {
        const target = event.target as HTMLInputElement;
        const file = target.files?.[0];

        if (!file) return;

        // Show loading indicator
        Swal.fire({
            title: 'Loading Configuration...',
            text: 'Please wait while we load your room configuration.',
            allowOutsideClick: false,
            allowEscapeKey: false,
            showConfirmButton: false,
            didOpen: () => {
                Swal.showLoading();
            },
            customClass: {
                popup: 'swal-popup'
            }
        });

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const configText = e.target?.result as string;
                if (!configText) {
                    throw new Error('File is empty or could not be read');
                }

                const config: RoomConfiguration = JSON.parse(configText);

                // Validate configuration structure
                if (!config.activeRoomId || !config.rooms || !config.furniture) {
                    throw new Error('Invalid configuration file structure');
                }

                await this.applyConfiguration(config);

                Swal.close();
                await Swal.fire({
                    title: 'Configuration Loaded!',
                    text: `Successfully loaded room configuration with ${config.furniture.length} furniture items.`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    customClass: {
                        popup: 'swal-toast'
                    }
                });
            } catch (error) {
                Swal.close();
                console.error('Config load error:', error);

                await Swal.fire({
                    title: 'Failed to Load Configuration',
                    text: error instanceof Error ? error.message : 'The configuration file appears to be corrupted or invalid.',
                    icon: 'error',
                    confirmButtonColor: '#4a9eff',
                    customClass: {
                        popup: 'swal-popup'
                    }
                });
            }
        };

        reader.onerror = async () => {
            Swal.close();
            await Swal.fire({
                title: 'File Read Error',
                text: 'Could not read the selected file. Please try again.',
                icon: 'error',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
        };

        reader.readAsText(file);

        // Clear the file input so the same file can be loaded again if needed
        target.value = '';
    }

    private async applyConfiguration(config: RoomConfiguration): Promise<void> {
        try {
            // Update room dimensions (use active room if multi-room is available)
            this.multiRoomManager.getAllRooms().forEach(rm => {
                if (this.multiRoomManager) {
                    this.multiRoomManager.removeRoom(rm.id);
                }
            });

            config.rooms.forEach((roomInstance) => {
                this.multiRoomManager!.createRoom(
                    roomInstance.name,
                    roomInstance.room.dimensions,
                    new Vector3(roomInstance.position._x, roomInstance.position._y, roomInstance.position._z),
                    false,
                    roomInstance.id
                );
            });

            this.furnitureManager.getAllFurniture().forEach(item => {
                if (item.systemDefined) return;
                this.furnitureManager.removeFurniture(item.id);
                console.log('Removed furniture item during config load:', item);
            });

            this.doorWindowManager?.getAllItems().forEach(item => {
                this.doorWindowManager?.removeItem(item.id);
                console.log('Removed door/window item during config load:', item);
            });

            const allRooms = this.multiRoomManager.getAllRooms();
            console.log('All rooms after config load:', allRooms);

            config.furniture.forEach(itemConfig => {
                if (!itemConfig.roomId && itemConfig.room_id) {
                    itemConfig.roomId = itemConfig.room_id; // Handle legacy property name
                }
                const roomInstance = allRooms.find(rm => rm.id === itemConfig.roomId);
                if (itemConfig.roomId) {
                    this.multiRoomManager.setActiveRoom(itemConfig.roomId);
                }
                const furnitureItem = this.furnitureManager.addFurnitureToRoom(
                    itemConfig.name,
                    new Vector3(itemConfig.position.x - (roomInstance?.position?.x ?? 0), itemConfig.position.y - (roomInstance?.position?.y ?? 0), itemConfig.position.z - (roomInstance?.position?.z ?? 0)),
                    roomInstance
                );


                if (furnitureItem) {
                    if (itemConfig.rotation.y) {
                        furnitureItem.mesh.rotation.y += itemConfig.rotation.y;
                        this.updateStatus(`Rotated ${furnitureItem.name}`, 'success');
                    }
                    this.furnitureManager.selectFurniture(furnitureItem.id);
                    this.furnitureManager.updateDimensions({ width: itemConfig.dimensions.width, depth: itemConfig.dimensions.depth, height: itemConfig.dimensions.height });
                    this.furnitureManager.deselectFurniture();
                }
                console.log('Adding furniture from config:', itemConfig, 'to room:', roomInstance, 'furniture item:', furnitureItem);
            });

            config.wallElements?.forEach(elementConfig => {
                const roomInstance = allRooms.find(rm => rm.id === elementConfig.roomId);
                if (!roomInstance) return;
                this.multiRoomManager.setActiveRoom(elementConfig.roomId);
                this.doorWindowManager?.AddWallItem(
                    elementConfig.roomId,
                    elementConfig.type,
                    elementConfig.wall,
                    elementConfig.position,
                    elementConfig.width,
                    elementConfig.height,
                    roomInstance?.room.getDimensions(),
                    roomInstance?.position,
                    elementConfig.yOffset,
                    elementConfig.enableVerticalDrag,
                    elementConfig.frameWidth,
                    elementConfig.frameDepth,
                    elementConfig.placeInsideRoom
                );
                console.log('Adding wall element from config:', elementConfig, 'to room:', roomInstance);
            });

            if (config.activeRoomId) {
                this.multiRoomManager.setActiveRoom(config.activeRoomId);
            }

            this.cameraController.alpha = config.camera.alpha;
            this.cameraController.beta = config.camera.beta;
            this.cameraController.radius = config.camera.radius;

            this.updateRoomInfo();
            // this.updateRoomList(this.multiRoomManager.getAllRooms(), this.multiRoomManager.getActiveRoom()?.id);
        } catch (error) {
            console.error('Error applying configuration:', error);
            throw error;
        }
    }

    private resetRoom(): void {
        Swal.fire({
            title: 'Reset Room',
            text: 'This will remove all rooms and furniture. Are you sure you want to proceed?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, Reset',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            customClass: {
                popup: 'swal-popup',
                confirmButton: 'swal-delete-btn'
            }
        }).then((result) => {
            if (result.isConfirmed) {
                this.multiRoomManager.getAllRooms().forEach(rm => {
                    this.multiRoomManager.removeRoom(rm.id);
                });

                const x = parseFloat((document.getElementById('room-x') as HTMLInputElement).value);
                const y = parseFloat((document.getElementById('room-y') as HTMLInputElement).value);

                const width = parseFloat((document.getElementById('room-width') as HTMLInputElement).value);
                const height = parseFloat((document.getElementById('room-height') as HTMLInputElement).value);
                const depth = parseFloat((document.getElementById('room-depth') as HTMLInputElement).value);

                this.multiRoomManager.createRoom('Main Room', { width, height, depth }, new Vector3(x, 0, y));

                this.furnitureManager.getAllFurniture().forEach(item => {
                    if (item.systemDefined) return;
                    this.furnitureManager.removeFurniture(item.id);
                });

                this.doorWindowManager?.getAllItems().forEach(item => {
                    this.doorWindowManager?.removeItem(item.id);
                });

                this.cameraController.alpha = -90 * (Math.PI / 180);
                this.cameraController.beta = 60 * (Math.PI / 180);
                this.cameraController.radius = 300;

                this.updateRoomInfo();
                // this.updateRoomList(this.multiRoomManager.getAllRooms(), this.multiRoomManager.getActiveRoom()?.id);
            }
        });
    }

    public updateSelectedInfo(item: any): void {
        const infoElement = document.getElementById('selected-info')!;
        const controlsElement = document.getElementById('transform-controls')!;
        const dimensionControlsElement = document.getElementById('dimension-controls')!;

        if (item) {
            const xInput = document.getElementById('furniture-x') as HTMLInputElement;
            const yInput = document.getElementById('furniture-y') as HTMLInputElement;
            const widthInput = document.getElementById('furniture-width') as HTMLInputElement;
            const depthInput = document.getElementById('furniture-depth') as HTMLInputElement;
            const heightInput = document.getElementById('furniture-height') as HTMLInputElement;
            const positionLabel = document.getElementById('position-label') as HTMLInputElement;
            const dimensionLabel = document.getElementById('dimension-label') as HTMLInputElement;
            const rotationControls = document.getElementsByClassName('transform-controls-rotations-and-scale') as HTMLCollectionOf<HTMLElement>;

            if ('name' in item) {
                infoElement.textContent = `Selected: ${item.name}`;
                dimensionLabel.textContent = `Dimensions (Length, Width, Height) (unit):`;
                controlsElement.style.display = 'grid';
                dimensionControlsElement.style.display = 'block';
                xInput.value = item.mesh.position.x.toFixed(2);
                yInput.value = item.mesh.position.z.toFixed(2);
                depthInput.style.display = 'inline-block';
                Array.from(rotationControls).forEach(el => el.style.display = 'block');
                widthInput.value = item.bounds.width;
                depthInput.value = item.bounds.depth;
                heightInput.value = item.bounds.height;
                console.log('Updated selected furniture info UI', item.bounds);
            } else {
                infoElement.textContent = `Selected: ${item.type}`;
                positionLabel.textContent = `${item.type === 'window' ? 'Position (X, Z) (unit):' : 'Position (X) (unit):'}`;
                dimensionLabel.textContent = `Dimensions (Length, Height) (unit):`;
                controlsElement.style.display = 'grid';
                dimensionControlsElement.style.display = 'block';
                const position = this.doorWindowManager?.getItemPositionOnWall(item);
                xInput.value = position ? position.x.toFixed(2) : '0.00';
                yInput.value = position ? position.y.toFixed(2) : '0.00';
                yInput.style.display = item.type === 'window' ? 'inline-block' : 'none';
                depthInput.style.display = 'none';
                Array.from(rotationControls).forEach(el => el.style.display = 'none');
                widthInput.value = item.width;
                heightInput.value = item.height;
                console.log('Updated selected furniture info UI', item);
            }
        } else {
            infoElement.textContent = 'No furniture, door/window selected';
            controlsElement.style.display = 'none';
            dimensionControlsElement.style.display = 'none';
        }
    }

    public updateStatus(message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info'): void {
        Swal.fire({
            title: message,
            icon: type,
            timer: 2500,
            showConfirmButton: false,
            toast: true,
            position: 'top-end',
            customClass: {
                popup: 'swal-toast'
            }
        });
    }

    public setRoomChangeCallback(callback: (dimensions: RoomDimensions) => void): void {
        this.onRoomChangeCallback = callback;
    }

    private async addAdjacentRoom(direction: 'north' | 'south' | 'east' | 'west'): Promise<void> {
        const activeRoom = this.multiRoomManager.getActiveRoom();
        if (!activeRoom) {
            this.updateStatus('No active room found', 'error');
            return;
        }

        try {
            // Use SweetAlert2 for room name input
            const { value: roomName, isConfirmed } = await Swal.fire({
                title: `Add New Room (${direction.toUpperCase()})`,
                text: `Enter a name for the new room to be added to the ${direction}:`,
                input: 'text',
                inputValue: `Room ${direction.slice(0, 1).toUpperCase() + direction.slice(1)}`,
                showCancelButton: true,
                confirmButtonText: 'Create Room',
                cancelButtonText: 'Cancel',
                confirmButtonColor: '#4a9eff',
                cancelButtonColor: '#6c757d',
                inputValidator: (value) => {
                    if (!value || value.trim().length === 0) {
                        return 'Room name cannot be empty!';
                    }
                    if (value.trim().length > 50) {
                        return 'Room name is too long!';
                    }
                    return null;
                },
                customClass: {
                    popup: 'swal-popup',
                    title: 'swal-title',
                    input: 'swal-input'
                }
            });

            if (!isConfirmed || !roomName) {
                return; // User cancelled
            }

            // Use current room dimensions as default for new room
            const currentDimensions = activeRoom.room.getDimensions();

            const newRoomId = this.multiRoomManager.addAdjacentRoom(
                activeRoom.id,
                direction,
                roomName.trim(),
                currentDimensions
            );

            if (newRoomId) {
                await Swal.fire({
                    title: 'Room Created!',
                    text: `Successfully added "${roomName.trim()}" to the ${direction}`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    customClass: {
                        popup: 'swal-toast'
                    }
                });
                this.updateRoomInfo();
            } else {
                await Swal.fire({
                    title: 'Failed to Create Room',
                    text: `Could not add room to the ${direction}. Please try again.`,
                    icon: 'error',
                    confirmButtonColor: '#4a9eff',
                    customClass: {
                        popup: 'swal-popup'
                    }
                });
            }
        } catch (error) {
            console.error('Error creating room:', error);
            await Swal.fire({
                title: 'Error',
                text: 'An unexpected error occurred while creating the room.',
                icon: 'error',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
        }
    }

    public updateRoomInfo(): void {
        if (!this.multiRoomManager) return;

        const activeRoom = this.multiRoomManager.getActiveRoom();
        const allRooms = this.multiRoomManager.getAllRooms();

        // Update current room info
        const currentRoomInfo = document.getElementById('current-room-info');
        if (currentRoomInfo && activeRoom) {
            currentRoomInfo.textContent = `Current: ${activeRoom.name}`;
        }

        // Update room count
        const roomCount = document.getElementById('room-count');
        if (roomCount) {
            roomCount.textContent = `Total Rooms: ${allRooms.length}`;
        }

        // Update room list
        this.updateRoomList(allRooms, activeRoom?.id);

        const roomListContainer = document.getElementById('room-list-container');
        if (roomListContainer) {
            roomListContainer.style.display = allRooms.length <= 1 ? 'none' : 'block';
        }
    }

    private updateRoomList(rooms: any[], activeRoomId?: string): void {
        const roomList = document.getElementById('room-list');
        if (!roomList) return;

        roomList.innerHTML = '';

        if (rooms.length <= 1) {
            roomList.classList.add('empty');
            roomList.innerHTML = 'Add adjacent rooms to see them here';
            return;
        }

        roomList.classList.remove('empty');

        rooms.forEach(room => {
            const roomElement = document.createElement('div');
            roomElement.className = `room-item ${room.id === activeRoomId ? 'active' : ''}`;
            roomElement.innerHTML = `
                <span class="room-name">${room.name}</span>
                ${room.id === activeRoomId ? '' : '<button class="switch-room-btn">Switch</button>'}
                <button class="delete-room-btn">🗑 </button>
            `;

            // Add event listener to the switch button
            const switchButton = roomElement.querySelector('.switch-room-btn');
            const deleteButton = roomElement.querySelector('.delete-room-btn');
            switchButton?.addEventListener('click', () => this.switchToRoom(room.id));
            deleteButton?.addEventListener('click', () => {

                Swal.fire({
                    title: 'Delete Room?',
                    text: `Are you sure you want to delete the room "${room.name}"? This action cannot be undone.`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#dc3545',
                    cancelButtonColor: '#6c757d',
                    confirmButtonText: 'Delete',
                    cancelButtonText: 'Cancel',
                    customClass: {
                        popup: 'swal-popup',
                        confirmButton: 'swal-delete-btn'
                    }
                }).then((result) => {
                    if (result.isConfirmed) {
                        this.furnitureManager.getAllFurniture().forEach(item => {
                            if (item.systemDefined) return;
                            if (item.room?.id !== room.id) return;
                            this.furnitureManager.removeFurniture(item.id);
                        });
                        this.doorWindowManager?.getAllItems().forEach(item => {
                            if (item.roomId !== room.id) return;
                            this.doorWindowManager?.removeItem(item.id);
                        });
                        this.multiRoomManager?.removeRoom(room.id);
                        this.updateRoomInfo();
                        //this.updateRoomList(this.multiRoomManager?.getAllRooms() || []);
                    }
                });
            });

            roomList.appendChild(roomElement);
        });
    }

    public switchToRoom(roomId: string): void {
        if (!this.multiRoomManager) return;

        const success = this.multiRoomManager.setActiveRoom(roomId);
        if (success) {
            const room = this.multiRoomManager.getActiveRoom();
            this.updateStatus(`Switched to ${room?.name || 'unknown room'}`, 'success');
            this.updateRoomInfo();
            this.furnitureManager.deselectFurniture();
            this.doorWindowManager?.deselectDoorWindow();

            // Update the UI sliders to match the new room's dimensions
            if (room) {
                this.updateRoomInfoUI(room);
                this.updateRoomInfo();
            }
        } else {
            this.updateStatus('Failed to switch rooms', 'error');
        }
    }

    public updateRoomInfoUI(room: RoomInstance): void {
        const titleInput = document.getElementById('room-title') as HTMLInputElement;
        const xInput = document.getElementById('room-x') as HTMLInputElement;
        const zInput = document.getElementById('room-y') as HTMLInputElement;
        const widthSlider = document.getElementById('room-width') as HTMLInputElement;
        const heightSlider = document.getElementById('room-height') as HTMLInputElement;
        const depthSlider = document.getElementById('room-depth') as HTMLInputElement;

        const widthValue = document.getElementById('width-value')!;
        const heightValue = document.getElementById('height-value')!;
        const depthValue = document.getElementById('depth-value')!;

        if (titleInput && xInput && zInput && widthSlider && heightSlider && depthSlider && widthValue && heightValue && depthValue) {
            titleInput.value = room.name;
            xInput.value = room.position.x.toString();
            zInput.value = room.position.z.toString();
            widthSlider.value = room.room.getDimensions().width.toString();
            heightSlider.value = room.room.getDimensions().height.toString();
            depthSlider.value = room.room.getDimensions().depth.toString();
            widthValue.innerText = widthSlider.value;
            heightValue.innerText = heightSlider.value;
            depthValue.innerText = depthSlider.value;
        }
    }

    private addWallElement(type: 'door' | 'window' | 'frame' | 'tv'): void {
        if (!this.doorWindowManager || !this.multiRoomManager) {
            this.updateStatus('Door/Window manager not available', 'error');
            return;
        }

        const wallSelect = document.getElementById('wall-select') as HTMLSelectElement;
        const selectedWall = wallSelect.value as 'north' | 'south' | 'east' | 'west';

        const activeRoom = this.multiRoomManager.getActiveRoom();
        if (!activeRoom) {
            this.updateStatus('No active room', 'error');
            return;
        }


        const roomDimensions = activeRoom.room.getDimensions();
        const roomPosition = activeRoom.position;
        console.log(`Adding ${type} to ${selectedWall} wall of room ${activeRoom.name} (dimensions:`, roomDimensions, 'position:', roomPosition, ')');

        switch (type) {
            case 'door':
                this.doorWindowManager.addDoor(
                    activeRoom.id,
                    selectedWall,
                    0.5,
                    roomDimensions.height * 2 / 6,
                    roomDimensions.height * 2 / 3,
                    roomDimensions,
                    roomPosition
                );
                break;
            case 'window':
                this.doorWindowManager.addWindow(
                    activeRoom.id,
                    selectedWall,
                    0.5,
                    roomDimensions.height * 2 / 3,
                    roomDimensions.height * 2 / 6,
                    roomDimensions,
                    roomPosition,
                    roomDimensions.height / 3
                );
                break;
            case 'frame':
                this.doorWindowManager.addFrame(
                    activeRoom.id,
                    selectedWall,
                    0.5,
                    20,
                    18,
                    roomDimensions,
                    roomPosition,
                    roomDimensions.height / 2
                );
                break;
            case 'tv':
                this.doorWindowManager.addTV(
                    activeRoom.id,
                    selectedWall,
                    0.5,
                    40,
                    25,
                    roomDimensions,
                    roomPosition,
                    roomDimensions.height / 2
                );
                break;
        }

        this.updateStatus(`Added window to ${selectedWall} wall`, 'success');
    }

    private async saveRoomDetails(): Promise<void> {
        const titleInput = document.getElementById('room-title') as HTMLInputElement;
        const xInput = document.getElementById('room-x') as HTMLInputElement;
        const yInput = document.getElementById('room-y') as HTMLInputElement;

        const title = titleInput.value.trim();
        const x = parseFloat(xInput.value) || 0;
        const y = parseFloat(yInput.value) || 0;

        if (!title) {
            await Swal.fire({
                title: 'Room Title Required',
                text: 'Please enter a room title before saving.',
                icon: 'warning',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
            return;
        }

        if (this.multiRoomManager) {
            const activeRoom = this.multiRoomManager.getActiveRoom();
            if (activeRoom) {
                const oldPosition = activeRoom.position.clone();
                const newPosition = new Vector3(x, activeRoom.position.y, y);
                const deltaPosition = newPosition.subtract(oldPosition);
                activeRoom.name = title;
                this.updateRoomInfo();
                this.multiRoomManager.repositionRoom(activeRoom.id, x, y);
                if (deltaPosition.length() > 0) {
                    this.furnitureManager.getAllFurniture().forEach(item => {
                        if (item.room?.id === activeRoom.id) {
                            item.mesh.position.addInPlace(deltaPosition);
                        }
                    }
                    );
                    this.doorWindowManager?.getAllItems().forEach(item => {
                        if (item.roomId === activeRoom.id) {
                            item.mesh.position.addInPlace(deltaPosition);
                        }
                    });
                }

                await Swal.fire({
                    title: 'Room Updated!',
                    text: `Room "${title}" has been updated with position (${x}, ${y}).`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    customClass: {
                        popup: 'swal-toast'
                    }
                });
            } else {
                await Swal.fire({
                    title: 'No Active Room',
                    text: 'Please select a room to update.',
                    icon: 'warning',
                    confirmButtonColor: '#4a9eff',
                    customClass: {
                        popup: 'swal-popup'
                    }
                });
            }
        } else {
            // Single room mode - just show a message
            await Swal.fire({
                title: 'Room Details Saved',
                text: `Room title: "${title}", Position: (${x}, ${y})`,
                icon: 'info',
                confirmButtonColor: '#4a9eff',
                customClass: {
                    popup: 'swal-popup'
                }
            });
        }
    }

    private updateRoomDetailsUI(): void {
        const titleInput = document.getElementById('room-title') as HTMLInputElement;
        const xInput = document.getElementById('room-x') as HTMLInputElement;
        const yInput = document.getElementById('room-y') as HTMLInputElement;

        if (this.multiRoomManager) {
            const activeRoom = this.multiRoomManager.getActiveRoom();
            if (activeRoom) {
                titleInput.value = activeRoom.name;
                xInput.value = activeRoom.position.x.toString();
                yInput.value = activeRoom.position.z.toString(); // Z in 3D space corresponds to Y in UI
                titleInput.disabled = false;
                xInput.disabled = false;
                yInput.disabled = false;
            } else {
                titleInput.value = '';
                xInput.value = '0';
                yInput.value = '0';
                titleInput.disabled = true;
                xInput.disabled = true;
                yInput.disabled = true;
            }
        } else {
            // Single room mode
            titleInput.value = 'Main Room';
            xInput.value = '0';
            yInput.value = '0';
            titleInput.disabled = false;
            xInput.disabled = false;
            yInput.disabled = false;
        }
    }
}