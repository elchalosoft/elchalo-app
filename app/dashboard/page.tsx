"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  updateDoc,
  addDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/Navbar";

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [gastos, setGastos] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const router = useRouter();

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

  useEffect(() => {
    if (!user) return;

    const qOrdenes = query(collection(db, "ordenes"), orderBy("creado_en", "desc"));
    const unsubOrdenes = onSnapshot(qOrdenes, (snap) => {
      setPresupuestos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const qGastos = query(collection(db, "gastos"), orderBy("creado_en", "desc"));
    const unsubGastos = onSnapshot(qGastos, (snap) => {
      setGastos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubOrdenes();
      unsubGastos();
    };
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando tablero del taller...
      </div>
    );
  }

  // CÁLCULOS FINANCIEROS EN VIVO
  const totalBruto = presupuestos.reduce((acc, p) => acc + (Number(p.total_final) || 0), 0);
  const totalCostosObra = presupuestos.reduce(
    (acc, p) => acc + (Number(p.costo_materiales) || 0) + (Number(p.gasto_logistico) || 0),
    0
  );
  const totalSueldos = presupuestos.reduce((acc, p) => acc + (Number(p.mano_obra) || 0), 0);
  const totalGastosPagados = gastos
    .filter((g) => g.estado === "Pagado")
    .reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  const utilidadLimpia = totalBruto - totalCostosObra - totalSueldos - totalGastosPagados;
  const cuentasPendientes = gastos.filter((g) => g.estado === "Pendiente");

  const handleLiquidarCuentaRapida = async (idCuenta: string, desc: string) => {
    if (!confirm(`¿Confirmas que ya pagaste "${desc}"?`)) return;
    await updateDoc(doc(db, "gastos", idCuenta), { estado: "Pagado" });
  };

  // DUPLICAR PRESUPUESTO EXISTENTE CON NUEVO FOLIO
  const handleDuplicarPresupuesto = async (origen: any) => {
    if (!confirm(`¿Clonar "${origen.nombre_proyecto}" como un nuevo presupuesto?`)) return;

    const snapTodas = await getDocs(collection(db, "ordenes"));
    const maxFolio = snapTodas.docs.reduce(
      (max, d) => Math.max(max, Number(d.data().folio) || 0),
      0
    );
    const siguienteFolio = maxFolio + 1;

    const { id, creado_en, ...datosCopia } = origen;

    const nuevoDoc = await addDoc(collection(db, "ordenes"), {
      ...datosCopia,
      folio: siguienteFolio,
      nombre_proyecto: `${origen.nombre_proyecto} (Copia)`,
      estado_obra: "Cotizado",
      fecha_emision: new Date().toLocaleDateString("es-CL"),
      abono: 0,
      saldo_pendiente: Number(origen.total_final) || 0,
      creado_en: serverTimestamp(),
    });

    router.push(`/presupuestos/${nuevoDoc.id}/editar`);
  };

  // FILTRADO EN TIEMPO REAL DE LA TABLA
  const presupuestosFiltrados = presupuestos.filter((p) => {
    const estadoActual = p.estado_obra || "Cotizado";
    const cumpleEstado = filtroEstado === "Todos" || estadoActual === filtroEstado;

    const texto = busqueda.toLowerCase();
    const folioStr = p.folio ? String(p.folio).padStart(3, "0") : "";
    const cumpleBusqueda =
      !texto ||
      (p.cliente || "").toLowerCase().includes(texto) ||
      (p.nombre_proyecto || "").toLowerCase().includes(texto) ||
      folioStr.includes(texto);

    return cumpleEstado && cumpleBusqueda;
  });

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");
  const badgeEstado = (estado: string) => {
    if (estado === "En Taller") return "bg-blue-100 text-blue-800 border border-blue-200";
    if (estado === "Listo") return "bg-purple-100 text-purple-800 border border-purple-200";
    if (estado === "Entregado") return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    return "bg-amber-100 text-amber-800 border border-amber-200";
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h1 className="text-xl font-bold text-slate-800">
            📊 Resumen Financiero del Taller
          </h1>
          <span className="text-xs text-slate-500">
            Conectado en tiempo real a Firebase Firestore
          </span>
        </div>

        {/* 5 TARJETAS DE FLUJO FINANCIERO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-blue-500">
            <span className="text-xs font-bold text-slate-400 uppercase block">
              💰 Ingresos Brutos
            </span>
            <span className="text-2xl font-bold text-slate-800 mt-1 block">
              {formatoCLP(totalBruto)}
            </span>
            <span className="text-[11px] text-slate-500">Obras cotizadas con IVA</span>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-amber-500">
            <span className="text-xs font-bold text-slate-400 uppercase block">
              🪵 Costo Directo Obra
            </span>
            <span className="text-2xl font-bold text-slate-800 mt-1 block">
              {formatoCLP(totalCostosObra)}
            </span>
            <span className="text-[11px] text-slate-500">Materiales + Bencina/Flete</span>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-purple-500">
            <span className="text-xs font-bold text-slate-400 uppercase block">
              🪚 Fondo Sueldos
            </span>
            <span className="text-2xl font-bold text-slate-800 mt-1 block">
              {formatoCLP(totalSueldos)}
            </span>
            <span className="text-[11px] text-slate-500">Jornadas acumuladas</span>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-red-500">
            <span className="text-xs font-bold text-slate-400 uppercase block">
              💸 Gastos Fijos Pagados
            </span>
            <span className="text-2xl font-bold text-red-600 mt-1 block">
              -{formatoCLP(totalGastosPagados)}
            </span>
            <span className="text-[11px] text-slate-500">Cuentas mensuales liquidadas</span>
          </div>

          <div className="bg-slate-900 p-5 rounded-xl shadow-md border-l-4 border-emerald-400 text-white">
            <span className="text-xs font-bold text-emerald-400 uppercase block">
              ✨ Utilidad Limpia Real
            </span>
            <span className="text-2xl font-bold text-white mt-1 block">
              {formatoCLP(utilidadLimpia)}
            </span>
            <span className="text-[11px] text-slate-400">Ganancia libre disponible</span>
          </div>
        </div>

        {/* ALERTA DE CUENTAS PENDIENTES POR PAGAR */}
        {cuentasPendientes.length > 0 && (
          <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl shadow-sm mb-8">
            <h3 className="text-xs font-bold text-amber-900 uppercase mb-2">
              ⚠️ Cuentas Pendientes por Liquidar ({cuentasPendientes.length})
            </h3>
            <div className="flex flex-wrap gap-3">
              {cuentasPendientes.map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-amber-200 px-3 py-2 rounded-lg flex items-center gap-3 text-xs shadow-xs"
                >
                  <span>
                    <b>{c.descripcion}</b> ({formatoCLP(c.monto)})
                  </span>
                  <button
                    onClick={() => handleLiquidarCuentaRapida(c.id, c.descripcion)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-1 rounded cursor-pointer"
                  >
                    ✓ Marcar Pagada
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TABLA DE PRESUPUESTOS CON FILTROS Y BUSCADOR */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
            <h2 className="text-base font-bold text-slate-800">
              📋 Presupuestos y Obras ({presupuestosFiltrados.length})
            </h2>

            {/* BUSCADOR */}
            <input
              type="text"
              placeholder="🔍 Buscar por cliente, obra o folio (#001)..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full sm:w-72 p-2 border border-slate-300 rounded-md text-xs"
            />
          </div>

          {/* BOTONES DE FILTRO RÁPIDO POR ESTADO */}
          <div className="flex flex-wrap gap-2 mb-4">
            {["Todos", "Cotizado", "En Taller", "Listo", "Entregado"].map((est) => (
              <button
                key={est}
                onClick={() => setFiltroEstado(est)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  filtroEstado === est
                    ? "bg-slate-900 text-amber-400"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {est}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                  <th className="p-3">Folio / Fecha</th>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">Proyecto / Mueble</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3 text-right">Total Obra</th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {presupuestosFiltrados.map((p) => {
                  const est = p.estado_obra || "Cotizado";
                  return (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3 text-xs">
                        <span className="font-bold text-amber-600 block">
                          #{p.folio ? String(p.folio).padStart(3, "0") : "---"}
                        </span>
                        <span className="text-slate-400">{p.fecha_emision}</span>
                      </td>
                      <td className="p-3 font-medium">{p.cliente}</td>
                      <td className="p-3">
                        {p.nombre_proyecto}
                        {p.archivo_3d && (
                          <span
                            className="ml-2 text-[11px] bg-slate-800 text-amber-400 px-1.5 py-0.5 rounded font-bold"
                            title="Incluye modelo 3D"
                          >
                            🧊 3D
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${badgeEstado(
                            est
                          )}`}
                        >
                          {est}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold text-slate-800">
                        {formatoCLP(p.total_final || 0)}
                      </td>
                      <td className="p-3 text-center space-x-2 whitespace-nowrap">
                        <Link
                          href={`/presupuestos/${p.id}`}
                          className="text-blue-600 hover:underline font-bold text-xs"
                        >
                          📄 PDF
                        </Link>
                        <Link
                          href={`/presupuestos/${p.id}/editar`}
                          className="text-amber-600 hover:underline font-bold text-xs"
                        >
                          ✏️ Editar
                        </Link>
<Link
  href={`/presupuestos/${p.id}/taller`}
  className="text-emerald-700 hover:underline font-bold text-xs"
>
  🪚 Taller
</Link>

                        <button
                          onClick={() => handleDuplicarPresupuesto(p)}
                          className="text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer"
                          title="Clonar este presupuesto con nuevo folio"
                        >
                          📋 Clonar
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {presupuestosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400 italic text-xs">
                      No se encontraron obras con ese filtro o búsqueda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
