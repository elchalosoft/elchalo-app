"use client";

import { useEffect, useState } from "react";

interface Visor3DProps {
  rutaArchivo: string;
  titulo?: string;
}

export default function Visor3D({ rutaArchivo, titulo }: Visor3DProps) {
  const [abierto, setAbierto] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  useEffect(() => {
    import("@google/model-viewer");
  }, []);

  if (!rutaArchivo) return null;

  const srcLimpio =
    rutaArchivo.startsWith("data:") ||
    rutaArchivo.startsWith("http") ||
    rutaArchivo.startsWith("/")
      ? rutaArchivo
      : `/${rutaArchivo}`;

  const ModelViewer = "model-viewer" as any;

  return (
    <div className="mb-8 print:hidden">
      <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3 rounded-t-xl border-b border-slate-700">
        <div className="flex items-center gap-2">
          <span className="text-lg">🧊</span>
          <span className="font-bold text-sm text-amber-400">
            Diseño 3D del Proyecto {titulo ? `— ${titulo}` : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAbierto(!abierto)}
          className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs px-3 py-1.5 rounded-md cursor-pointer"
        >
          {abierto ? "▲ Ocultar Visor 3D" : "🧊 Ver Diseño 3D"}
        </button>
      </div>

      {abierto && (
        <div className="w-full h-[400px] bg-gradient-to-b from-slate-200 to-slate-300 rounded-b-xl border border-t-0 border-slate-300 relative overflow-hidden shadow-inner">
          {errorCarga ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center text-slate-700">
              <span className="text-3xl mb-2">📦</span>
              <p className="font-bold text-sm">
                No se encontró el archivo 3D en el servidor ({srcLimpio})
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Si el archivo pesa más de 900 KB, asegúrate de copiarlo dentro de la carpeta{" "}
                <b>public/uploads/</b> de tu proyecto y subirlo con <b>git push</b>.
              </p>
            </div>
          ) : (
            <ModelViewer
              src={srcLimpio}
              alt={titulo || "Mueble 3D"}
              camera-controls
              auto-rotate
              environment-image="neutral"
              exposure="1.2"
              shadow-intensity="1"
              ar
              ar-modes="webxr scene-viewer quick-look"
              onError={() => setErrorCarga(true)}
              style={{ width: "100%", height: "100%", outline: "none" }}
            >
              <button
                slot="ar-button"
                className="absolute bottom-3 right-3 bg-slate-900 text-amber-400 font-bold text-xs px-3 py-2 rounded-lg shadow-lg"
              >
                📱 Ver en tu espacio (AR)
              </button>
            </ModelViewer>
          )}
          <span className="absolute bottom-3 left-4 text-[11px] text-slate-600 font-medium pointer-events-none">
            🖱️ Arrastra para girar 360° · 🔍 Rueda o dedos para acercar
          </span>
        </div>
      )}
    </div>
  );
}
