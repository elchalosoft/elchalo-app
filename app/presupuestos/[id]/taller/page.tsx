"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../../../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Visor3D from "../../../../components/Visor3D";

export default function OrdenTallerPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [id, setId] = useState("");
  const [pedido, setPedido] = useState<any>(null);
  const [guardando, setGuardando] = useState(false);

  const [etapas, setEtapas] = useState({
    material_comprado: false,
    corte_tableros: false,
    pegado_tapacanto: false,
    mecanizado_herrajes: false,
    armado_estructura: false,
    control_calidad: false,
  });
  const [notasTaller, setNotasTaller] = useState("");
  const router = useRouter();

  useEffect(() => {
    const segmentos = window.location.pathname.split("/");
    const pedidoId = segmentos[segmentos.length - 2] || "";
    setId(pedidoId);

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
      }
    });
    return () => unsub();
  }, [router]);

  useEffect(() => {
    if (!user || !id || id === "[id]") return;

    const cargarOrden = async () => {
      const snap = await getDoc(doc(db, "ordenes", id));
      if (snap.exists()) {
        const d = snap.data();
        setPedido({ id: snap.id, ...d });
        if (d.checklist_taller) {
          setEtapas((prev) => ({ ...prev, ...d.checklist_taller }));
        }
        setNotasTaller(d.notas_taller || "");
      } else {
        router.push("/dashboard");
      }
      setLoading(false);
    };

    cargarOrden();
  }, [user, id, router]);

  const toggleEtapa = async (clave: keyof typeof etapas) => {
    const nuevasEtapas = { ...etapas, [clave]: !etapas[clave] };
    setEtapas(nuevasEtapas);

    const completadas = Object.values(nuevasEtapas).filter(Boolean).length;
    let nuevoEstadoObra = pedido.estado_obra || "Cotizado";
    if (completadas > 0 && completadas < 6 && nuevoEstadoObra === "Cotizado") {
      nuevoEstadoObra = "En Taller";
    } else if (completadas === 6 && nuevoEstadoObra !== "Entregado") {
      nuevoEstadoObra = "Listo";
    }

    await updateDoc(doc(db, "ordenes", id), {
      checklist_taller: nuevasEtapas,
      estado_obra: nuevoEstadoObra,
    });
    setPedido((prev: any) => ({ ...prev, estado_obra: nuevoEstadoObra }));
  };

  const handleGuardarNotas = async () => {
    setGuardando(true);
    await updateDoc(doc(db, "ordenes", id), {
      notas_taller: notasTaller,
    });
    setGuardando(false);
    alert("✅ Notas técnicas guardadas en la Orden de Taller.");
  };

  if (loading || !pedido) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando Orden de Trabajo...
      </div>
    );
  }

  const totalEtapas = Object.keys(etapas).length;
  const etapasListas = Object.values(etapas).filter(Boolean).length;
  const porcentaje = Math.round((etapasListas / totalEtapas) * 100);

  const listaTareas: { key: keyof typeof etapas; titulo: string; detalle: string }[] = [
    {
      key: "material_comprado",
      titulo: "1. Compra y Recepción de Tableros / Herrajes",
      detalle: "Verificar melaminas, fondos durolac, tapacantos y quincallería completa en taller.",
    },
    {
      key: "corte_tableros",
      titulo: "2. Dimensionado y Corte de Piezas",
      detalle: "Revisar escuadra, medidas de despiece y sentido de veta de la madera.",
    },
    {
      key: "pegado_tapacanto",
      titulo: "3. Pegado y Refilado de Tapacanto PVC",
      detalle:
        pedido.total_tapacanto_metros > 0
          ? `Contempla ${pedido.total_tapacanto_metros} metros lineales registrados.`
          : "Aplicar en cantos visibles según plano.",
    },
    {
      key: "mecanizado_herrajes",
      titulo: "4. Perforación Cazoletas y Rieles",
      detalle: pedido.tiene_cajones
        ? "⚠️ Incluye cajoneras telescópicas (verificar holgura de 13mm por lado)."
        : "Marcar bisagras rectas/curvas, soportes de repisa y tiradores.",
    },
    {
      key: "armado_estructura",
      titulo: "5. Pre-armado, Encolado y Fijación",
      detalle: "Verificar diagonales, niveles de puertas y suavidad de cierre.",
    },
    {
      key: "control_calidad",
      titulo: "6. Limpieza, Embalaje y Carga en Camioneta",
      detalle: "Retirar marcas de lápiz, revisar tornillos/tapas y proteger esquinas para traslado.",
    },
  ];
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12 print:bg-white print:pb-0">
      {/* BARRA SUPERIOR DE ACCIONES */}
      <div className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="text-sm text-amber-400 hover:underline font-bold">
            ← Volver al Panel
          </Link>
          <Link
            href={`/presupuestos/${id}`}
            className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded font-bold"
          >
            📄 Ver Cotización Comercial
          </Link>
        </div>

        <button
          onClick={() => window.print()}
          className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-4 py-2 rounded-md text-xs font-bold cursor-pointer"
        >
          🖨️ Imprimir Hoja de Taller
        </button>
      </div>

      {/* CONTENIDO DE LA ORDEN DE TRABAJO (SIN PRECIOS) */}
      <div className="max-w-4xl mx-auto mt-6 bg-white p-8 rounded-xl shadow-md border-t-8 border-slate-900 print:shadow-none print:mt-0 print:p-2">
        {/* ENCABEZADO TÉCNICO */}
        <div className="flex flex-wrap justify-between items-start border-b-2 border-slate-800 pb-4 mb-6">
          <div>
            <span className="bg-slate-900 text-amber-400 text-[11px] font-bold px-2.5 py-1 rounded uppercase tracking-wider">
              Orden Interna de Fabricación · Sin Valores
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">
              {pedido.nombre_proyecto}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Cliente: <b>{pedido.cliente}</b> · Estado actual:{" "}
              <span className="font-bold text-blue-700">{pedido.estado_obra || "Cotizado"}</span>
            </p>
          </div>

          <div className="text-right">
            <div className="text-xl font-black text-slate-800">
              Folio #{pedido.folio ? String(pedido.folio).padStart(3, "0") : id.slice(0, 6).toUpperCase()}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Jornadas estimadas: <b>{pedido.dias_trabajo || 1} día(s)</b>
            </div>
            <div className="text-xs text-slate-500">
              Acceso instalación: <b className="uppercase">{pedido.log_tipo_acceso || "Normal"}</b>
            </div>
          </div>
        </div>

        {/* BARRA DE PROGRESO EN TALLER */}
        <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:hidden">
          <div className="flex justify-between text-xs font-bold text-slate-700 mb-1.5">
            <span>Progreso de Fabricación en Taller</span>
            <span className="text-emerald-700">
              {etapasListas} de {totalEtapas} etapas ({porcentaje}%)
            </span>
          </div>
          <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full transition-all duration-300"
              style={{ width: `${porcentaje}%` }}
            />
          </div>
        </div>

        {/* VISOR 3D DE REFERENCIA PARA EL BANCO DE TRABAJO */}
        {pedido.archivo_3d && (
          <Visor3D rutaArchivo={pedido.archivo_3d} titulo={`Plano 3D: ${pedido.nombre_proyecto}`} />
        )}

        {/* LISTA DE MATERIALES Y CANTIDADES (SIN COSTOS) */}
        <div className="mb-8">
          <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-200 pb-2 mb-3">
            📦 Lista de Materiales y Quincallería (Solo Cantidades)
          </h2>

          {pedido.materiales && pedido.materiales.length > 0 ? (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-800 text-white text-xs uppercase">
                  <th className="p-2.5 w-12 text-center">Listo</th>
                  <th className="p-2.5">Material / Tablero / Herraje</th>
                  <th className="p-2.5 text-center w-28">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {pedido.materiales.map((m: any, idx: number) => (
                  <tr key={idx} className="border-b border-slate-200">
                    <td className="p-2.5 text-center">
                      <input type="checkbox" className="w-4 h-4 accent-slate-900 cursor-pointer" />
                    </td>
                    <td className="p-2.5 font-medium text-slate-800">{m.descripcion}</td>
                    <td className="p-2.5 text-center font-bold text-slate-900">
                      {m.cantidad} u.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-slate-500 italic">
              Este proyecto no tiene desglose detallado de materiales cargado.
            </p>
          )}

          {/* ESPECIFICACIONES TÉCNICAS RÁPIDAS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 bg-amber-50/70 border border-amber-200 p-3 rounded-lg text-xs">
            <div>
              <b>🎞️ Tapacanto PVC:</b>{" "}
              {pedido.total_tapacanto_metros > 0
                ? `${pedido.total_tapacanto_metros} metros lineales`
                : "No especificado"}
            </div>
            <div>
              <b>🔩 Cajoneras:</b>{" "}
              {pedido.tiene_cajones ? "SÍ incluye correderas telescópicas" : "Sin cajoneras"}
            </div>
          </div>
        </div>

        {/* CHECKLIST DE ETAPAS DE PRODUCCIÓN */}
        <div className="mb-8">
          <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-200 pb-2 mb-3">
            🪚 Control de Etapas en Taller (Haz clic para marcar avance)
          </h2>

          <div className="space-y-2.5">
            {listaTareas.map((tarea) => {
              const marcada = etapas[tarea.key];
              return (
                <div
                  key={tarea.key}
                  onClick={() => toggleEtapa(tarea.key)}
                  className={`p-3 rounded-lg border flex items-start gap-3 cursor-pointer transition ${
                    marcada
                      ? "bg-emerald-50/70 border-emerald-300"
                      : "bg-white border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => {}}
                    className="w-5 h-5 mt-0.5 accent-emerald-600 cursor-pointer"
                  />
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        marcada ? "line-through text-emerald-800" : "text-slate-800"
                      }`}
                    >
                      {tarea.titulo}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{tarea.detalle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* NOTAS TÉCNICAS / MEDIDAS DE RECTIFICACIÓN */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
            📐 Notas Técnicas, Descuentos de Bisagras o Medidas Rectificadas en Terreno:
          </label>
          <textarea
            rows={4}
            placeholder="Ej: Descontar 3mm en puertas superiores por desnivel de muro izquierdo. Usar tarugos de 8mm..."
            value={notasTaller}
            onChange={(e) => setNotasTaller(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded-lg text-sm"
          />
          <div className="mt-3 flex justify-end print:hidden">
            <button
              type="button"
              onClick={handleGuardarNotas}
              disabled={guardando}
              className="bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs px-5 py-2.5 rounded-lg cursor-pointer"
            >
              {guardando ? "Guardando..." : "💾 Guardar Notas Técnicas"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
