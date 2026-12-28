"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";

interface MaterialItem {
  descripcion: string;
  cantidad: number;
  costo: number;
}

export default function NuevoPresupuestoPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [clientesLista, setClientesLista] = useState<any[]>([]);
  const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState("");
    const [insumosLista, setInsumosLista] = useState<any[]>([]);
      const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [insumoCatalogoActivo, setInsumoCatalogoActivo] = useState<any>(null);

  const [insumoSeleccionadoId, setInsumoSeleccionadoId] = useState("");
  const [archivo3d, setArchivo3d] = useState("");


  const router = useRouter();

  // 1. DATOS DEL CLIENTE Y PROYECTO
  const [cliente, setCliente] = useState("");
  const [telefono, setTelefono] = useState("569");
  const [nombreProyecto, setNombreProyecto] = useState("");
  const [diasTrabajo, setDiasTrabajo] = useState(3);
  const [abono, setAbono] = useState(0);
  const [precioManual, setPrecioManual] = useState(0);

  // 2. MATERIALES DINÁMICOS
  const [materiales, setMateriales] = useState<MaterialItem[]>([]);
  const [matDesc, setMatDesc] = useState("");
  const [matCant, setMatCant] = useState(1);
  const [matCosto, setMatCosto] = useState("");
  const [metrosTapacanto, setMetrosTapacanto] = useState(0);
  const [tieneCajones, setTieneCajones] = useState(false);

  // 3. LOGÍSTICA CAMIONETA
  const [kmBarraca, setKmBarraca] = useState(25);
  const [viajesBarraca, setViajesBarraca] = useState(1);
  const [kmCliente, setKmCliente] = useState(15);
  const [tipoAcceso, setTipoAcceso] = useState("normal");

  // CANDADO DE SEGURIDAD
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [router]);

  // CARGAR CARTERA DE CLIENTES PARA EL SELECTOR
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "clientes"), orderBy("nombre", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const lista = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setClientesLista(lista);

      // Si venimos desde "+ Cotizar" en la página de clientes, preseleccionarlo
      const params = new URLSearchParams(window.location.search);
      const preId = params.get("clienteId");
      if (preId) {
        const encontrado = lista.find((c: any) => c.id === preId);
        if (encontrado) {
          aplicarDatosCliente(encontrado);
        }
      }
    });
    return () => unsub();
  }, [user]);
  // CARGAR CATÁLOGO DE INSUMOS PARA COTIZAR EN 1 CLIC
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "insumos"), orderBy("nombre", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setInsumosLista(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  const handleSeleccionarInsumo = (idInsumo: string, cantidadActual: number) => {
    setInsumoSeleccionadoId(idInsumo);
    if (!idInsumo) return;
    const encontrado = insumosLista.find((i) => i.id === idInsumo);
    if (encontrado) {
      setMatDesc(`${encontrado.nombre} (${encontrado.unidad})`);
      setMatCosto(String(encontrado.precio_unitario * (cantidadActual || 1)));
    }
  };
  const aplicarDatosCliente = (c: any) => {
    setClienteSeleccionadoId(c.id);
    setCliente(c.nombre || "");
    setTelefono(c.telefono || "569");
    if (c.km_aprox !== undefined) {
      setKmCliente(Number(c.km_aprox));
    }
  };

  const handleSeleccionarCliente = (idSeleccionado: string) => {
    setClienteSeleccionadoId(idSeleccionado);
    if (!idSeleccionado) return;
    const encontrado = clientesLista.find((c) => c.id === idSeleccionado);
    if (encontrado) {
      aplicarDatosCliente(encontrado);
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
    const cant = Number(matCant) || 1;
    setMatCosto(String(insumo.precio_unitario * cant));
    setMostrarSugerencias(false);
  };

  const handleCambioCantidad = (nuevaCantidad: number) => {
    setMatCant(nuevaCantidad);
    if (insumoCatalogoActivo && nuevaCantidad > 0) {
      setMatCosto(String(insumoCatalogoActivo.precio_unitario * nuevaCantidad));
    }
  };

  const agregarMaterial = async () => {
    const descLimpia = matDesc.trim();
    const cantNum = Number(matCant) || 1;
    const costoTotalNum = Number(matCosto) || 0;
    if (!descLimpia || costoTotalNum <= 0) return;

    const precioUnitarioNuevo = Math.round(costoTotalNum / cantNum);

    // 1. Si venía del catálogo y cambió su precio unitario -> actualizar en Firebase
    if (insumoCatalogoActivo) {
      if (precioUnitarioNuevo !== Number(insumoCatalogoActivo.precio_unitario)) {
        await updateDoc(doc(db, "insumos", insumoCatalogoActivo.id), {
          precio_unitario: precioUnitarioNuevo,
          actualizado_en: new Date().toLocaleDateString("es-CL"),
        });
      }
    } else {
      // 2. Si es un material nuevo escrito a mano y no existe -> guardarlo en el catálogo
      const yaExiste = insumosLista.some(
        (i) => i.nombre?.toLowerCase() === descLimpia.toLowerCase()
      );
      if (!yaExiste) {
        await addDoc(collection(db, "insumos"), {
          nombre: descLimpia,
          categoria: "Tableros y Melaminas",
          unidad: "Unidad",
          precio_unitario: precioUnitarioNuevo,
          actualizado_en: new Date().toLocaleDateString("es-CL"),
          creado_en: serverTimestamp(),
        });
      }
    }

    // 3. Agregar a la lista de materiales del presupuesto actual
    setMateriales([
      ...materiales,
      { descripcion: descLimpia, cantidad: cantNum, costo: costoTotalNum },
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

  // =========================================================================
  // ECUACIÓN EXACTA DE TALLER (Idéntica a tu exportar-presupuesto.php)
  // =========================================================================
  const costoMateriales = materiales.reduce((acc, m) => acc + m.costo, 0);

  const rendimientoCamioneta = 10.0;
  const precioLitro = 1350.0;
  const costoBencinaBarraca = ((viajesBarraca * (kmBarraca * 2)) / rendimientoCamioneta) * precioLitro;
  const costoBencinaEntrega = ((kmCliente * 2) / rendimientoCamioneta) * precioLitro;

  let recargoAcceso = 0;
  if (tipoAcceso === "escaleras") recargoAcceso = 45000;
  if (tipoAcceso === "departamento_ascensor") recargoAcceso = 20000;

  const gastoLogistico = Math.round(costoBencinaBarraca + costoBencinaEntrega + recargoAcceso);
  const recargo25 = Math.round(costoMateriales * 0.25);
  const manoObra = Math.round(diasTrabajo * 36750);
  const utilidad = Math.round(manoObra * 0.3);

  const subtotalCalculado = costoMateriales + recargo25 + manoObra + utilidad + gastoLogistico;
  const totalCalculado = Math.round(subtotalCalculado * 1.19);

  // APLICACIÓN DE REDONDEO MANUAL SI EXISTE
  const totalFinal = precioManual > 0 ? precioManual : totalCalculado;
  const subtotalNeto = precioManual > 0 ? Math.round(totalFinal / 1.19) : subtotalCalculado;
  const iva = totalFinal - subtotalNeto;
  const saldoPendiente = totalFinal - abono;

  // GUARDAR PRESUPUESTO EN FIRESTORE
  const handleGuardarPresupuesto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim()) return alert("Ingresa el nombre del cliente.");

    setGuardando(true);
    try {
        const snapTodas = await getDocs(collection(db, "ordenes"));
const maxFolio = snapTodas.docs.reduce(
  (max, d) => Math.max(max, Number(d.data().folio) || 0),
  0
);
const siguienteFolio = maxFolio + 1;

      const docRef = await addDoc(collection(db, "ordenes"), {
        cliente: cliente.trim(),
        telefono: telefono.trim(),
        nombre_proyecto: nombreProyecto.trim() || "Mueble a Medida",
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
        total_final: totalFinal,
        abono: Number(abono),
        saldo_pendiente: saldoPendiente,
        creado_en: serverTimestamp(),
        fecha_emision: new Date().toLocaleDateString("es-CL"),
        archivo_3d: archivo3d.trim(),
        folio: siguienteFolio,
      });

      // Redirigimos directo a la ficha / vista previa del PDF recién creado
      router.push(`/presupuestos/${docRef.id}`);
    } catch (error) {
      alert("Error al guardar el presupuesto en Firebase.");
      setGuardando(false);
    }
  };

  const handleLogout = async () => {
    if (confirm("¿Seguro que deseas cerrar sesión?")) {
      await signOut(auth);
      router.push("/");
    }
  };

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Abriendo cotizador de taller...
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      {/* MENÚ SUPERIOR */}
      <Navbar />

      <main className="max-w-7xl mx-auto p-6">
        <h1 className="text-xl font-bold text-slate-800 mb-6">
          🪚 Nuevo Presupuesto y Cubicaciones de Taller
        </h1>

        <form onSubmit={handleGuardarPresupuesto} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* COLUMNA IZQUIERDA Y CENTRAL (2/3) */}
          <div className="lg:col-span-2 space-y-6">
            {/* BLOQUE 1: CLIENTE Y OBRA */}
            <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-amber-400">
              <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2 mb-4">
                1. Datos del Cliente y Proyecto
              </h2>
                            {/* SELECTOR RÁPIDO DE CARTERA DE CLIENTES */}
              <div className="mb-4 bg-amber-50/60 border border-amber-200 p-3 rounded-lg">
                <label className="block text-xs font-bold text-amber-900 mb-1">
                  👥 Cargar Cliente Guardado (Opcional):
                </label>
                <select
                  value={clienteSeleccionadoId}
                  onChange={(e) => handleSeleccionarCliente(e.target.value)}
                  className="w-full p-2 border border-amber-300 rounded-md text-sm bg-white"
                >
                  <option value="">-- Escribir cliente nuevo manualmente --</option>
                  {clientesLista.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.sector} - {c.km_aprox} km)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nombre del Cliente Mandante:
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Juan Pérez"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    required
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Teléfono WhatsApp (con 569):
                  </label>
                  <input
                    type="text"
                    placeholder="56912345678"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nombre de la Obra / Mueble:
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Closet Melamina Roble Rústico 2.40m + Cajonera"
                    value={nombreProyecto}
                    onChange={(e) => setNombreProyecto(e.target.value)}
                    required
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                  />
                </div>
              </div>
            </div>

            {/* BLOQUE 2: LISTA DINÁMICA DE MATERIALES */}
            <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-blue-500">
              <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2 mb-4">
                2. Insumos, Tableros y Herrajes
              </h2>
              {/* SELECTOR RÁPIDO DESDE CATÁLOGO DE PRECIOS */}
              <div className="mb-3 bg-blue-50/60 border border-blue-200 p-2.5 rounded-lg">
                <label className="block text-[11px] font-bold text-blue-900 mb-1">
                  🪵 Elegir desde tu Catálogo de Precios (Opcional):
                </label>
                <select
                  value={insumoSeleccionadoId}
                  onChange={(e) => handleSeleccionarInsumo(e.target.value, matCant)}
                  className="w-full p-2 border border-blue-300 rounded-md text-xs bg-white"
                >
                  <option value="">-- Escribir material manual --</option>
                  {insumosLista.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.nombre} — {formatoCLP(ins.precio_unitario)} / {ins.unidad}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-4 relative">
                {/* INPUT CON AUTOCOMPLETADO EN VIVO */}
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

                  {/* LISTA FLOTANTE DE COINCIDENCIAS */}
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

                {/* CANTIDAD */}
                <input
                  type="number"
                  min={1}
                  value={matCant}
                  onChange={(e) => handleCambioCantidad(Number(e.target.value))}
                  className="sm:col-span-2 p-2.5 border border-slate-300 rounded-md text-sm text-center"
                />

                {/* COSTO TOTAL (EDITABLE SI SUBIÓ EL PRECIO) */}
                {/* CANTIDAD */}
                <input
                  type="number"
                  min={1}
                  value={matCant}
                  onChange={(e) => setMatCant(Number(e.target.value))}
                  className="sm:col-span-2 p-2.5 border border-slate-300 rounded-md text-sm text-center"
                  title="Cantidad de unidades / planchas"
                />

                {/* PRECIO UNITARIO ($) */}
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    placeholder="Precio unit. ($)"
                    value={matCosto}
                    onChange={(e) => setMatCosto(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                    title="Ingresa el valor de 1 unidad; el sistema multiplicará por la cantidad"
                  />
                  {Number(matCosto) > 0 && (
                    <span className="text-[11px] font-bold text-emerald-700 block mt-0.5 text-right">
                      Total: {formatoCLP((Number(matCant) || 1) * Number(matCosto))}
                    </span>
                  )}
                </div>


                {/* BOTÓN AÑADIR */}
                <button
                  type="button"
                  onClick={agregarMaterial}
                  className="sm:col-span-2 bg-blue-600 text-white font-bold text-xs rounded-md py-2.5 hover:bg-blue-700 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>


              {materiales.length > 0 ? (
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
              ) : (
                <p className="text-xs text-slate-400 italic mb-4">
                  Agrega los tableros, bisagras, correderas y tornillos arriba.
                </p>
              )}

              {/* EXTRAS DE CUBICACIÓN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Metros de Tapacanto PVC (Detalle PDF):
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
                    🔩 Incluye Sistema de Cajoneras Telescópicas
                  </label>
                </div>
              </div>
            </div>
            {/* BLOQUE 3: LOGÍSTICA CAMIONETA Y JORNADAS */}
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
            </div>
          </div>

          {/* COLUMNA DERECHA (1/3): RESUMEN FINANCIERO EN VIVO */}
          <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-slate-800 h-fit space-y-4">
            <h2 className="text-sm font-bold text-slate-800 uppercase border-b border-slate-100 pb-2">
              💰 Desglose Financiero en Vivo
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
                <span>TOTAL OBRA:</span>
                <span>{formatoCLP(totalFinal)}</span>
              </div>
            </div>

            {/* REDONDEO MANUAL Y ABONO */}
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
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Si escribes un valor redondo (ej: 650000), recalcula el neto hacia atrás.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  💵 Abono Inicial Recibido ($ CLP):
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
              {guardando ? "Guardando en Firebase..." : "💾 Guardar y Ver PDF Formal"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
