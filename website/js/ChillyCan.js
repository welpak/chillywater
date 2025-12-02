// js/ChillyCan.js
// This module does one thing: It builds and returns the 3D Can Mesh.

(function(global) {
  
  global.ChillyCan = {
    build: function() {
      // 1. Create Canvas for Label
      const canvas = document.createElement('canvas');
      canvas.width = 1024; 
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');

      // --- PAINT THE LABEL ---
      
      // Background Gradient (Silver/White/Silver)
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0.0, '#cccccc'); 
      grad.addColorStop(0.2, '#ffffff'); 
      grad.addColorStop(0.5, '#f0f0f0'); 
      grad.addColorStop(0.8, '#ffffff'); 
      grad.addColorStop(1.0, '#cccccc'); 
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 1024);

      // The Navy Blue Block
      ctx.fillStyle = "#001e4d"; 
      ctx.fillRect(100, 100, 824, 824);

      // Text Configuration
      ctx.save();
      ctx.translate(512, 512);
      ctx.rotate(-Math.PI / 2); // Vertical Text
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // "CHILLY"
      ctx.font = "900 150px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("CHILLY", 0, -80);

      // "WATER"
      ctx.font = "900 150px sans-serif";
      ctx.fillStyle = "#54c3ff";
      ctx.fillText("WATER", 0, 80);
      
      // "Pure Canned" small text
      ctx.font = "700 40px sans-serif";
      ctx.fillStyle = "#cccccc";
      ctx.fillText("PURE CANNED PERFECTION", 0, 220);
      
      ctx.restore();

      // --- CREATE 3D MATERIAL ---
      
      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = 16; // Sharp texture at angles

      // Cylinder: RadiusTop, RadiusBot, Height, Segments
      const geometry = new THREE.CylinderGeometry(1.0, 1.0, 3.4, 64);
      
      // We use StandardMaterial so it reacts to light (shine)
      const material = new THREE.MeshStandardMaterial({
        map: texture,
        metalness: 0.6,
        roughness: 0.35,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = "HeroCan"; // For debugging
      return mesh;
    }
  };

})(window);