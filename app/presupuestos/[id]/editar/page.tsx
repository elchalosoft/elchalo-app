"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  getDoc,
  updateDoc,
  addDoc,
  serverTimestamp,
  collection,
  onSnapshot,
  query,
  orderBy,
  where,
} from "firebase/firestore";
import { auth, db } from "../../../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../../../components/Navbar";

interface MaterialItem {
  descripcion: string;
  cantidad: number;
  costo: number;
}

export default function EditarPresupuestoPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [id, setId] = useState("");
  const [insumosLista, setInsumosLista] = useState<any[]>([]);
    const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [insumoCatalogoActivo, setInsumoCatalogoActivo] = useState<any>(null);
  const [insumoSeleccionadoId, setInsumoSeleccionadoId] = useState("");
  const router = useRouter();
  const [archivo3d, setArchivo3d] = useState("");


  // Campos editables
  const [cliente, setCliente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [nombreProyecto, setNombreProyecto] = useState("");
  const [estadoObra, setEstadoObra] = useState("Cotizado");
  const [diasTrabajo, setDiasTrabajo] = useState(3);
  const [abono, setAbono] = useState(0);
  const [precioManual, setPrecioManual] = useState(0);

  const [materiales, setMateriales] = useState<MaterialItem[]>([]);
  const [matDesc, setMatDesc] = useState("");
  const [matCant, setMatCant] = useState(1);
  const [matCosto, setMatCosto] = useState("");
  const [metrosTapacanto, setMetrosTapacanto] = useState(0);
  const [tieneCajones, setTieneCajones] = useState(false);

  const [kmBarraca, setKmBarraca] = useState(25);
  const [viajesBarraca, setViajesBarraca] = useState(1);
  const [kmCliente, setKmCliente] = useState(15);
  const [tipoAcceso, setTipoAcceso] = useState("normal");
  const [folio, setFolio] = useState<number | null>(null);
  const [planillasProyecto, setPlanillasProyecto] = useState<any[]>([]);
const [verListadoApuntes, setVerListadoApuntes] = useState(false);


  // 1. SEGURIDAD Y LECTURA DE ID DESDE URL (/presupuestos/[id]/editar)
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

  // 2. CARGAR DATOS DEL PRESUPUESTO Y CATÁLOGO
  useEffect(() => {
    if (!user || !id || id === "[id]") return;

    const cargarDatos = async () => {
      const snap = await getDoc(doc(db, "ordenes", id));
      if (snap.exists()) {
        const d = snap.data();
        setCliente(d.cliente || "");
        setTelefono(d.telefono || "569");
        setNombreProyecto(d.nombre_proyecto || "");
        setEstadoObra(d.estado_obra || "Cotizado");
        setDiasTrabajo(Number(d.dias_trabajo) || 1);
        setAbono(Number(d.abono) || 0);
        setPrecioManual(Number(d.precio_manual) || 0);
        setMateriales(d.materiales || []);
        setMetrosTapacanto(Number(d.total_tapacanto_metros) || 0);
        setTieneCajones(Boolean(d.tiene_cajones));
        setKmBarraca(Number(d.log_km_barraca) || 0);
        setViajesBarraca(Number(d.log_viajes_barraca) || 0);
        setKmCliente(Number(d.log_km_cliente) || 0);
        setTipoAcceso(d.log_tipo_acceso || "normal");
        setArchivo3d(d.archivo_3d || "");
        setFolio(d.folio || null);
      } else {
        alert("Presupuesto no encontrado.");
        router.push("/dashboard");
      }
      setLoading(false);
    };

    cargarDatos();

    const qInsumos = query(collection(db, "insumos"), orderBy("nombre", "asc"));
    const unsubInsumos = onSnapshot(qInsumos, (snap) => {
      setInsumosLista(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
 const qPlanillas = query(
   collection(db, "planillas_taller"),
   where("orden_id", "==", id)
 );
 const unsubPlanillas = onSnapshot(qPlanillas, (snap) => {
   setPlanillasProyecto(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
 });

   return () => { unsubInsumos(); unsubPlanillas(); };
  }, [user, id, router]);

  const handleSeleccionarInsumo = (idInsumo: string, cantidadActual: number) => {
    setInsumoSeleccionadoId(idInsumo);
    if (!idInsumo) return;
    const encontrado = insumosLista.find((i) => i.id === idInsumo);
    if (encontrado) {
      setMatDesc(`${encontrado.nombre} (${encontrado.unidad})`);
      setMatCosto(String(encontrado.precio_unitario * (cantidadActual || 1)));
    }
  };

  // FILTRAR COINCIDENCIAS MIENTRAS ESCRIBES ("mel...", "bis...", etc.)
  const sugerenciasInsumos = matDesc.trim()
    ? insumosLista.filter((ins) =>
        ins.nombre?.toLowerCase().includes(matDesc.trim().toLowerCase())
      )
    : [];

  const seleccionarSugerencia = (insumo: any) => {
    setInsumoCatalogoActivo(insumo);
    setMatDesc(insumo.nombre);
    setMatCosto(String(insumo.precio_unitario)); // Ahora carga el Precio Unitario directo
    setMostrarSugerencias(false);
  };

  const agregarMaterial = async () => {
    const descLimpia = matDesc.trim();
    const cantNum = Number(matCant) || 1;
    const precioUnitarioNum = Math.round(Number(matCosto) || 0);
    if (!descLimpia || precioUnitarioNum <= 0) return;

    const costoTotalLinea = cantNum * precioUnitarioNum;

    // 1. Si venía del catálogo y cambió su precio unitario -> actualizar en Firebase
    if (insumoCatalogoActivo) {
      if (precioUnitarioNum !== Number(insumoCatalogoActivo.precio_unitario)) {
        await updateDoc(doc(db, "insumos", insumoCatalogoActivo.id), {
          precio_unitario: precioUnitarioNum,
          actualizado_en: new Date().toLocaleDateString("es-CL"),
        });
      }
    } else {
      // 2. Si es un material nuevo escrito a mano -> guardarlo en el catálogo con su precio unitario
      const yaExiste = insumosLista.some(
        (i) => i.nombre?.toLowerCase() === descLimpia.toLowerCase()
      );
      if (!yaExiste) {
        await addDoc(collection(db, "insumos"), {
          nombre: descLimpia,
          categoria: "Tableros y Melaminas",
          unidad: "Unidad",
          precio_unitario: precioUnitarioNum,
          actualizado_en: new Date().toLocaleDateString("es-CL"),
          creado_en: serverTimestamp(),
        });
      }
    }

    // 3. Agregar a la lista de materiales con el total multiplicado (Cantidad x Precio Unitario)
    setMateriales([
      ...materiales,
      { descripcion: descLimpia, cantidad: cantNum, costo: costoTotalLinea },
    ]);

    setMatDesc("");
    setMatCant(1);
    setMatCosto("");
    setInsumoCatalogoActivo(null);
    setMostrarSugerencias(false);
  };



  const eliminarMaterial = (index: number) => {
    setMateriales(materiales.filter((_, i) => i !== index));
  };

  // ECUACIÓN EXACTA DE TALLER
  const costoMateriales = materiales.reduce((acc, m) => acc + m.costo, 0);
  const costoBencinaBarraca = ((viajesBarraca * (kmBarraca * 2)) / 10.0) * 1350.0;
  const costoBencinaEntrega = ((kmCliente * 2) / 10.0) * 1350.0;

  let recargoAcceso = 0;
  if (tipoAcceso === "escaleras") recargoAcceso = 45000;
  if (tipoAcceso === "departamento_ascensor") recargoAcceso = 20000;

  const gastoLogistico = Math.round(costoBencinaBarraca + costoBencinaEntrega + recargoAcceso);
  const recargo25 = Math.round(costoMateriales * 0.25);
  const manoObra = Math.round(diasTrabajo * 36750);
  const utilidad = Math.round(manoObra * 0.3);

  const subtotalCalculado = costoMateriales + recargo25 + manoObra + utilidad + gastoLogistico;
  const totalCalculado = Math.round(subtotalCalculado * 1.19);

  const totalFinal = precioManual > 0 ? precioManual : totalCalculado;
  const subtotalNeto = precioManual > 0 ? Math.round(totalFinal / 1.19) : subtotalCalculado;
  const iva = totalFinal - subtotalNeto;
  const saldoPendiente = totalFinal - abono;

  const handleActualizarPresupuesto = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await updateDoc(doc(db, "ordenes", id), {
        cliente: cliente.trim(),
        telefono: telefono.trim(),
        nombre_proyecto: nombreProyecto.trim(),
        estado_obra: estadoObra,
        dias_trabajo: Number(diasTrabajo),
        materiales,
        total_tapacanto_metros: Number(metrosTapacanto),
        tiene_cajones: tieneCajones,
        log_km_barraca: Number(kmBarraca),
        log_viajes_barraca: Number(viajesBarraca),
        log_km_cliente: Number(kmCliente),
        log_tipo_acceso: tipoAcceso,
        costo_materiales: costoMateriales,
        gasto_logistico: gastoLogistico,
        mano_obra: manoObra,
        utilidad_y_recargo: utilidad + recargo25,
        subtotal_neto: subtotalNeto,
        iva,
        precio_manual: Number(precioManual),
        total_final: totalFinal,
        abono: Number(abono),
        saldo_pendiente: saldoPendiente,
        archivo_3d: archivo3d.trim(),

      });
      setGuardando(false);
      router.push(`/presupuestos/${id}`);
    } catch (error) {
      alert("Error al actualizar el presupuesto.");
      setGuardando(false);
    }
  };

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando presupuesto para edición...
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="text-xl font-bold text-slate-800">
✏️ Editar Presupuesto #{folio ? String(folio).padStart(3, "0") : id.slice(0, 6).toUpperCase()}
          </h1>
          <Link
            href={`/presupuestos/${id}`}
            className="text-sm font-bold text-slate-600 hover:text-slate-900"
          >
            ← Cancelar y volver al PDF
          </Link>
        </div>
       <div className="flex items-center gap-3">
         <button
           type="button"
           onClick={() => setVerListadoApuntes(!verListadoApuntes)}
           className="bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold px-3.5 py-2 rounded-lg cursor-pointer shadow"
         >
           📐 Apuntes ({planillasProyecto.length}) {verListadoApuntes ? "▲" : "▼"}
         </button>

         <Link
           href={`/presupuestos/${id}`}
           className="text-sm font-bold text-slate-600 hover:text-slate-900"
         >
           ← Cancelar y volver al PDF
         </Link>
       </div>
     {verListadoApuntes && (
       <div className="mb-6 bg-amber-50 border border-amber-300 p-4 rounded-xl shadow-sm">
         <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
           <h2 className="text-xs font-bold text-amber-950 uppercase">
             📊 Hojas de Cálculo y Apuntes Vinculados a este Proyecto
           </h2>
           <Link
             href={`/tablas?ordenId=${id}`}
             className="bg-slate-900 text-amber-400 text-xs font-bold px-3 py-1.5 rounded-md hover:bg-slate-800"
           >
             + Crear Nueva Hoja para esta Obra
           </Link>
         </div>

         {planillasProyecto.length > 0 ? (
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
             {planillasProyecto.map((hoja) => (
               <Link
                 key={hoja.id}
                 href={`/tablas?hojaId=${hoja.id}`}
                 className="bg-white hover:bg-amber-100/60 border border-amber-200 p-3 rounded-lg flex items-center justify-between text-xs font-bold text-slate-800 transition"
               >
                 <span className="truncate">📄 {hoja.titulo}</span>
                 <span className="text-blue-600 ml-2 shrink-0">Abrir →</span>
               </Link>
             ))}
           </div>
         ) : (
           <p className="text-xs text-amber-800 italic">
             Este proyecto aún no tiene hojas de cálculo vinculadas. Haz clic en "+ Crear Nueva Hoja para esta Obra".
           </p>
         )}
       </div>
     )}

        <form onSubmit={handleActualizarPresupuesto} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* COLUMNA IZQUIERDA (2/3) */}
          <div className="lg:col-span-2 space-y-6">
            {/* BLOQUE 1: CLIENTE, OBRA Y ESTADO */}
            <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-amber-400">
              <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2 mb-4">
                1. Cliente, Proyecto y Avance de Obra
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nombre Cliente:
                  </label>
                  <input
                    type="text"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    required
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Teléfono WhatsApp:
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Estado del Proyecto:
                  </label>
                  <select
                    value={estadoObra}
                    onChange={(e) => setEstadoObra(e.target.value)}
                    className="w-full p-2.5 border border-amber-400 bg-amber-50/50 rounded-md text-sm font-bold"
                  >
                    <option value="Cotizado">🟡 Cotizado (En espera)</option>
                    <option value="En Taller">🔵 En Taller (Fabricando)</option>
                    <option value="Listo">🟣 Listo para Entrega</option>
                    <option value="Entregado">🟢 Entregado y Cerrado</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nombre de la Obra / Mueble:
                  </label>
                  <input
                    type="text"
                    value={nombreProyecto}
                    onChange={(e) => setNombreProyecto(e.target.value)}
                    required
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
              </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    🧊 Diseño 3D del Mueble (.glb - Opcional):
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      accept=".glb"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 900 * 1024) {
                          setArchivo3d(`uploads/${file.name}`);
                          alert(
                            `📦 Archivo pesado (${(file.size / 1024 / 1024).toFixed(1)} MB). Copia "${file.name}" en tu carpeta public/uploads/ antes de hacer git push.`
                          );
                        } else {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              setArchivo3d(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-slate-900 file:text-amber-400 hover:file:bg-slate-800 cursor-pointer"
                    />
                    {archivo3d && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                          ✅ Modelo 3D listo
                        </span>
                        <button
                          type="button"
                          onClick={() => setArchivo3d("")}
                          className="text-xs text-red-500 font-bold hover:underline cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    )}
                  </div>
                </div>

            </div>

            {/* BLOQUE 2: MATERIALES */}
                        {/* BLOQUE 2: MATERIALES */}
            <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-blue-500">
              <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2 mb-4">
                2. Insumos, Tableros y Herrajes
              </h2>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-4 relative items-start">
                {/* 1. MATERIAL CON AUTOCOMPLETADO EN VIVO (6 columnas) */}
                <div className="sm:col-span-6 relative">
                  <input
                    type="text"
                    placeholder="Escribe material (ej: melamina, bisagra)..."
                    value={matDesc}
                    onFocus={() => setMostrarSugerencias(true)}
                    onBlur={() => setTimeout(() => setMostrarSugerencias(false), 180)}
                    onChange={(e) => {
                      setMatDesc(e.target.value);
                      setInsumoCatalogoActivo(null);
                      setMostrarSugerencias(true);
                    }}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />

                  {mostrarSugerencias && sugerenciasInsumos.length > 0 && (
                    <div className="absolute z-30 left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-lg shadow-xl max-h-52 overflow-y-auto">
                      {sugerenciasInsumos.map((ins) => (
                        <button
                          key={ins.id}
                          type="button"
                          onMouseDown={() => seleccionarSugerencia(ins)}
                          className="w-full text-left px-3 py-2 hover:bg-amber-50 border-b border-slate-100 flex items-center justify-between text-xs cursor-pointer"
                        >
                          <span className="font-bold text-slate-800">{ins.nombre}</span>
                          <span className="text-emerald-700 font-bold whitespace-nowrap ml-2">
                            {formatoCLP(ins.precio_unitario)} / {ins.unidad}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. CANTIDAD (2 columnas) */}
                <input
                  type="number"
                  min={1}
                  value={matCant}
                  onChange={(e) => setMatCant(Number(e.target.value))}
                  className="sm:col-span-2 p-2.5 border border-slate-300 rounded-md text-sm text-center"
                  title="Cantidad de unidades"
                />

                {/* 3. PRECIO UNITARIO ($) (2 columnas) */}
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    placeholder="Precio unit."
                    value={matCosto}
                    onChange={(e) => setMatCosto(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                    title="Valor de 1 unidad"
                  />
                  {Number(matCosto) > 0 && (
                    <span className="text-[11px] font-bold text-emerald-700 block mt-0.5 text-right">
                      Total: {formatoCLP((Number(matCant) || 1) * Number(matCosto))}
                    </span>
                  )}
                </div>

                {/* 4. BOTÓN AÑADIR (2 columnas) */}
                <button
                  type="button"
                  onClick={agregarMaterial}
                  className="sm:col-span-2 bg-blue-600 text-white font-bold text-xs rounded-md py-3 hover:bg-blue-700 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>



              {materiales.length > 0 && (
                <table className="w-full text-left border-collapse text-sm mb-4">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                      <th className="p-2">Material</th>
                      <th className="p-2 text-center">Cant.</th>
                      <th className="p-2 text-right">Costo</th>
                      <th className="p-2 text-center">Quitar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materiales.map((m, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="p-2">📦 {m.descripcion}</td>
                        <td className="p-2 text-center">{m.cantidad} u.</td>
                        <td className="p-2 text-right font-medium">{formatoCLP(m.costo)}</td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => eliminarMaterial(idx)}
                            className="text-red-500 font-bold text-xs cursor-pointer"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Metros de Tapacanto PVC:
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={metrosTapacanto}
                    onChange={(e) => setMetrosTapacanto(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tieneCajones}
                      onChange={(e) => setTieneCajones(e.target.checked)}
                      className="w-4 h-4 accent-amber-500"
                    />
                    🔩 Incluye Cajoneras Telescópicas
                  </label>
                </div>
              </div>
            </div>
            {/* BLOQUE 3: JORNADAS Y LOGÍSTICA */}
            <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-emerald-500">
              <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2 mb-4">
                3. Jornadas de Taller y Logística de Camioneta
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Días de Trabajo ($36.750/día):
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={diasTrabajo}
                    onChange={(e) => setDiasTrabajo(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Km a Barraca (solo ida):
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={kmBarraca}
                    onChange={(e) => setKmBarraca(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Vueltas a Barraca:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={viajesBarraca}
                    onChange={(e) => setViajesBarraca(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Km a Casa Cliente (solo ida):
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={kmCliente}
                    onChange={(e) => setKmCliente(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tipo de Acceso en Instalación:
                  </label>
                  <select
                    value={tipoAcceso}
                    onChange={(e) => setTipoAcceso(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
                  >
                    <option value="normal">🏠 Casa / Primer Piso (Sin recargo)</option>
                    <option value="departamento_ascensor">🏢 Depto con Ascensor (+$20.000)</option>
                    <option value="escaleras">🪜 Subida por Escaleras (+$45.000)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA (1/3): RECÁLCULO EN VIVO */}
          <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-slate-800 h-fit space-y-4">
            <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2">
              💰 Recálculo en Vivo
            </h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>📦 Materiales e Insumos:</span>
                <span className="font-medium">{formatoCLP(costoMateriales)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>🪚 Mano de Obra ({diasTrabajo}d):</span>
                <span className="font-medium">{formatoCLP(manoObra)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>🚚 Logística y Fletes:</span>
                <span className="font-medium">{formatoCLP(gastoLogistico)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>✨ Utilidad + Recargo 25%:</span>
                <span className="font-bold">{formatoCLP(utilidad + recargo25)}</span>
              </div>
              <hr className="border-slate-100 my-2" />
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Neto:</span>
                <span className="font-medium">{formatoCLP(subtotalNeto)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>IVA (19%):</span>
                <span className="font-medium">{formatoCLP(iva)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-blue-900 bg-blue-50 p-3 rounded-lg border border-blue-200">
                <span>TOTAL ACTUALIZADO:</span>
                <span>{formatoCLP(totalFinal)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  🎯 Redondeo Manual Final (Opcional):
                </label>
                <input
                  type="number"
                  placeholder={`Sugerido: ${totalCalculado}`}
                  value={precioManual || ""}
                  onChange={(e) => setPrecioManual(Number(e.target.value))}
                  className="w-full p-2 border border-amber-300 bg-amber-50/40 rounded-md text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  💵 Abono Recibido ($ CLP):
                </label>
                <input
                  type="number"
                  min={0}
                  value={abono || ""}
                  onChange={(e) => setAbono(Number(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded-md text-sm"
                />
              </div>

              {abono > 0 && (
                <div className="flex justify-between text-sm font-bold text-amber-800 bg-amber-50 p-2.5 rounded border border-amber-200">
                  <span>Saldo por Cobrar:</span>
                  <span>{formatoCLP(saldoPendiente)}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3.5 bg-slate-900 text-amber-400 font-bold text-sm rounded-lg hover:bg-slate-800 transition cursor-pointer shadow"
            >
              {guardando ? "Guardando cambios..." : "💾 Guardar Cambios y Ver PDF"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
