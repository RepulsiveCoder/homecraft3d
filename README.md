# HomeCraft 3D

A powerful web-based 3D room design application built with Babylon.js, TypeScript, and Vite. Create and customize virtual rooms with furniture placement, manipulation, and realistic 3D rendering.

**Author:** Abdullah Ibne Alam<br />
**Date:** January 22, 2026<br />
**Built with:** TypeScript, Babylon.js<br />
**Live:** 🔗 [https://homecraft3d.repulsivecoder.pro/](https://homecraft3d.repulsivecoder.pro/)


## ⛬ History

I started working on this project on October 28, 2025, but had to pause on October 31, 2025, due to unavoidable reasons. On January 22, 2026, I fixed some issues and released a version. If anyone is interested in contributing, please [Contact Me](https://abdullahibnealam.com/work-with-me?url=https://github.com/RepulsiveCoder/homecraft3d).


## 🖼 Screenshots

| Preview | Preview 2 |
|:-----------:|:--------:|
| ![Preview](public/images/og-image.png) | ![Preview 2](public/images/og-image-2.png) |

## Features

### 🏠 Room Creation
- **Adjustable Dimensions**: Create rectangular rooms with customizable width, height, and depth
- **Real-time Updates**: Modify room dimensions dynamically with intuitive slider controls
- **Realistic Materials**: Walls, floor, and ceiling with appropriate textures and lighting

### 🪑 Furniture Management
- **Predefined Furniture**: Chair, Table, Bed, and Bookshelf models
- **Easy Placement**: Click-to-add furniture with automatic positioning

### 🎮 Interactive Controls
- **Drag & Drop**: Move furniture around the room with mouse controls
- **Rotation**: Rotate furniture pieces for optimal placement
- **Scaling**: Resize furniture to fit your design needs
- **Selection**: Click to select furniture with visual feedback

### 🔍 Collision Detection
- **Boundary Checking**: Prevents furniture from being placed outside room bounds
- **Visual Feedback**: Red highlighting when furniture doesn't fit
- **Smart Positioning**: Automatic constraint checking during movement

### 🎨 Lighting & Shadows
- **Realistic Lighting**: Ambient and directional lighting for depth perception
- **Dynamic Shadows**: Real-time shadow casting for enhanced realism
- **Professional Rendering**: High-quality 3D visualization

### 💾 Save & Load
- **Configuration Export**: Save complete room designs as JSON files
- **Import Functionality**: Load previously saved room configurations
- **Data Persistence**: Maintain furniture positions, rotations, and scaling

## Technology Stack

- **Frontend Framework**: Vite + TypeScript
- **3D Engine**: Babylon.js 6.0
- **Model Loading**: Babylon.js Loaders
- **UI Framework**: Vanilla HTML/CSS with custom styling
- **Build Tool**: Vite for fast development and production builds

## Getting Started

### Prerequisites

- Node.js (version 16 or higher)
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd homecraft3d
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

4. **Open in browser**
   Navigate to `http://localhost:5173` to start designing!

### Building for Production

```bash
npm run build
```

The production build will be created in the `dist` directory.


## Usage Guide

### Creating a Room

1. **Adjust Dimensions**: Use the sliders in the control panel to set room width, height, and depth
2. **Real-time Preview**: Watch your room update immediately as you adjust dimensions

### Adding Furniture

1. **Select Furniture Type**: Click one of the furniture buttons (Chair, Table, Bed, Bookshelf)
2. **Automatic Placement**: Furniture appears at the room center
3. **Multiple Items**: Add multiple pieces of the same or different furniture types

### Manipulating Furniture

1. **Selection**: Click on any furniture piece to select it
2. **Movement**: Drag selected furniture around the room
3. **Rotation**: Use the rotate buttons for precise orientation
4. **Scaling**: Resize furniture with scale up/down buttons
5. **Deletion**: Remove unwanted furniture with the delete button
6. **Reset**: Return furniture to original transform with the reset button

### Collision Detection

- **Visual Feedback**: Furniture turns red when outside room boundaries
- **Smart Constraints**: Automatic boundary checking prevents invalid placements
- **Real-time Updates**: Collision detection works during drag operations

### Saving and Loading

1. **Save Configuration**: Click "Save Room" to download a JSON file
2. **Load Configuration**: Click "Load Room" and select a previously saved file
3. **Complete State**: Saves room dimensions and all furniture positions/transformations

## Customization

### Adding New Furniture

1. Place glTF/GLB model files in `public/models/`
2. Update the `furnitureConfigs` array in `FurnitureManager.ts`
3. Add corresponding UI buttons in `UIController.ts`

### Modifying Materials

- Edit material properties in `Room.ts` and `FurnitureManager.ts`
- Customize colors, textures, and lighting effects

### Extending UI

- Add new controls in `UIController.ts`
- Update styling in `style.css`
- Implement new functionality in respective manager classes

## Browser Compatibility

- **Chrome**: 80+
- **Firefox**: 75+
- **Safari**: 13+
- **Edge**: 80+

Requires WebGL support for 3D rendering.

## Performance Notes

- Optimized for rooms with up to 50 furniture pieces
- Shadow quality automatically adjusts based on performance
- Efficient mesh management with disposal on removal

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).

## Acknowledgments

- **Babylon.js Team**: For the excellent 3D engine
- **Vite Team**: For the fast build tool
- **TypeScript Team**: For type safety and developer experience

---

**Happy Room Designing! 🏠✨**