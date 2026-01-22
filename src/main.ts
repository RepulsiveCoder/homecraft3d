import './style.css'
import { BabylonEngine } from './core/BabylonEngine'
import { CameraController } from './core/CameraController'
import { FurnitureManager } from './furniture/FurnitureManager'
import { DragController } from './components/DragController'
import { UIController } from './ui/UIController'
import { MultiRoomManager } from './components/MultiRoomManager'
import { DoorWindowManager } from './components/DoorWindowManager'
import { Vector3 } from '@babylonjs/core'

class HomeCraft3D {
    private babylonEngine!: BabylonEngine;
    private cameraController!: CameraController;
    private furnitureManager!: FurnitureManager;
    private dragController!: DragController;
    private uiController!: UIController;
    private multiRoomManager!: MultiRoomManager;
    private doorWindowManager!: DoorWindowManager;

    constructor() {
        this.init();
    }

    private async init(): Promise<void> {
        // Create canvas and append to app
        const canvas = document.createElement('canvas');
        canvas.id = 'renderCanvas';
        canvas.style.width = '100%';
        canvas.style.height = '100vh';
        canvas.style.display = 'block';

        const app = document.querySelector<HTMLDivElement>('#app')!;
        app.innerHTML = '';
        app.appendChild(canvas);

        // Initialize Babylon.js engine
        this.babylonEngine = new BabylonEngine('renderCanvas');
        const scene = this.babylonEngine.getScene();

        // Initialize camera
        this.cameraController = new CameraController(scene, canvas);

        // Initialize room
        // this.room = new Room(scene);

        // Initialize furniture manager
        this.furnitureManager = new FurnitureManager(scene);
        await this.furnitureManager.loadPredefinedFurniture();

        // Initialize multi-room manager
        this.multiRoomManager = new MultiRoomManager(scene);

        // Initialize door/window manager
        this.doorWindowManager = new DoorWindowManager(scene, canvas);

        // Create the initial room in the multi-room system
        const initialDimensions = { width: 144, height: 72, depth: 120 };
        this.multiRoomManager.createRoom('Main Room', initialDimensions, new Vector3(0, 0, 0), true);

        // Initialize UI
        this.uiController = new UIController(this.multiRoomManager, this.furnitureManager, this.cameraController.getCamera());

        // Connect the door/window manager to the UI
        this.uiController.setDoorWindowManager(this.doorWindowManager);

        // Set up room data callback for door/window manager
        this.doorWindowManager.setRoomDataCallback((roomId: string) => {
            const roomInstance = this.multiRoomManager.getAllRooms().find(r => r.id === roomId);
            if (roomInstance) {
                return {
                    dimensions: roomInstance.room.getDimensions(),
                    position: roomInstance.position
                };
            }
            return null;
        });

        // Initialize drag controller
        this.dragController = new DragController(scene, this.furnitureManager, canvas);

        // Set up callback to handle new furniture being added
        this.furnitureManager.setOnFurnitureAddedCallback((item) => {
            this.dragController.setupFurnitureAction(item);
        });

        // Set up callback to handle furniture selection changes
        this.furnitureManager.setOnSelectionChangedCallback((item) => {
            this.uiController.updateSelectedInfo(item);
            if (item?.room) {
                this.multiRoomManager.setActiveRoom(item.room.id);
            }
        });

        this.furnitureManager.setOnDeSelectionCallback(() => {
            this.uiController.updateSelectedInfo(null);
        });

        this.multiRoomManager.setOnActiveRoomSelectionCallback((roomInstance) => {
            this.cameraController.getCamera().target = roomInstance.position;
            this.uiController.updateRoomInfoUI(roomInstance);
        });

        // Set initial room bounds from the active room
        const initialBounds = this.multiRoomManager.getActiveRoomBounds();
        if (initialBounds) {
            this.dragController.updateRoomBounds(initialBounds);
        }

        console.log('DragController initialized successfully.');

        // Connect UI selection events to drag controller
        this.connectUIToSelection();

        // Set up room change callback to update bounds for the active room
        this.uiController.setRoomChangeCallback((_dimensions) => {
            // Get bounds from the active room in the multi-room system
            const activeRoom = this.multiRoomManager.getActiveRoom();
            const position = activeRoom ? activeRoom.position : Vector3.Zero();
            const activeBounds = this.multiRoomManager.getActiveRoomBounds();
            if (activeBounds && this.dragController) {
                this.dragController.updateRoomBounds(activeBounds);
            }
            if (activeRoom?.id) {
                this.multiRoomManager.repositionRoom(activeRoom.id, position.x, position.z);
            }
            console.log('Room dimensions changed:', { position, _dimensions });
        });

        this.cameraController.getCamera().onViewMatrixChangedObservable.add(() => {
            this.uiController.onCameraMove(this.cameraController.getCamera());
        });

        this.dragController.setOnDragStartCallback((item) => {
            this.uiController.updateFurniturePositionOnUI(item);
        });

        this.dragController.setOnDragEndCallback((item) => {
            console.log('Drag ended for item:', item?.name);
            this.uiController.updateFurniturePositionOnUI(item);
        });

        this.dragController.setOnDragMoveCallback((item) => {
            this.uiController.updateFurniturePositionOnUI(item);
        });

        // Add some sample furniture
        this.addSampleFurniture();

        // Focus camera on room center
        this.cameraController.focusOnTarget(Vector3.Zero(), 300);

        console.log('HomeCraft 3D initialized successfully!');
    }

    private connectUIToSelection(): void {
        // We'll set up a simple event system to update the UI when furniture is selected
        // The DragController will handle selection through the FurnitureManager
        console.log('UI selection connection established');
    }

    private addSampleFurniture(): void {
        const activeRoom = this.multiRoomManager.getActiveRoom();
        if (activeRoom) {
            const chair = this.furnitureManager.addFurnitureToRoom('Chair', new Vector3(-52, 0, 42), activeRoom);
            const table = this.furnitureManager.addFurnitureToRoom('Table', new Vector3(-52, 0, 48), activeRoom);
            const bed = this.furnitureManager.addFurnitureToRoom('Bed', new Vector3(52, 0, 20), activeRoom);
            console.log('Sample furniture added:', { chair, table, bed });
        } else {
            console.warn('No active room found to add sample furniture.');
        }
    }
}

// Initialize the application
new HomeCraft3D();
