"use client";

import { useEffect } from "react";

interface Visor3DProps {
  rutaArchivo: string;
  titulo?: string;
}

export default function Visor3D({ rutaArchivo, titulo }: Visor3DProps) {
  useEffect(() => {
    // Cargar el script oficial de Google model-viewer solo una vez en el navegador
    if (!document.querySelector('script[src*="model-viewer"]')) {
      const script = document.createElement("script");
      script.type = "module";
      script.src = "https://googleapis.com/ajax/libs/model-viewer/3.4.0/model-viewer.min.js";
      document.head.appendChild(script);
    }
  }, []);

  if (!rutaArchivo) return null;

  // Normalizar ruta (si viene como "uploads/archivo.glb" o "/uploads/archivo.glb")
  const srcLimpio = rutaArchivo.startsWith("http") || rutaArchivo.startsWith("/")
    ? rutaArchivo
    : `/${rutaArchivo}`;

  const ModelViewer = "model-viewer" as any;

  return (
    <div className="mb-8 bg-slate-900 rounded-xl overflow-hidden border border-slate-700 shadow-md print:hidden">
      <div className="px-4 py-2.5 bg-slate-800 flex items-center justify-between text-xs">
        <span className="font-bold text-amber-400">
          🧊 Vista Previa 3D Interactiva {titulo ? `— ${titulo}` : ""}
        </span>
        <span className="text-slate-400">
          🖱️ Arrastra para girar · 🔍 Rueda/Dedos para zoom
        </span>
      </div>

      <div className="w-full h-[380px] bg-gradient-to-b from-slate-800 to-slate-950 relative">
        <ModelViewer
          src={srcLimpio}
          alt={titulo || "Diseño 3D Mueble"}
          camera-controls
          auto-rotate
          shadow-intensity="1"
          ar
          ar-modes="webxr scene-viewer quick-look"
          style={{ width: "100%", height: "100%", outline: "none" }}
        >
          <button
            slot="ar-button"
            className="absolute bottom-3 right-3 bg-amber-400 text-slate-900 font-bold text-xs px-3 py-2 rounded-lg shadow-lg"
          >
            📱 Ver en tu espacio (AR)
          </button>
        </ModelViewer>
      </div>
    </div>
  );
}
