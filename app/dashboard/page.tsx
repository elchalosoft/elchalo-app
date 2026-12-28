"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, orderBy, doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/Navbar";

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [presupuestos, setPresupuestos] = useState<any[]>([]);
  const [gastos, setGastos] = useState<any[]>([]);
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

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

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

        {/* TABLA DE ÚLTIMOS PRESUPUESTOS */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
            <h2 className="text-base font-bold text-slate-800">
              📋 Últimos Presupuestos ({presupuestos.length})
            </h2>
            <Link
              href="/presupuestos/nuevo"
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + Crear nuevo presupuesto →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">Proyecto / Mueble</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3 text-right">Total Obra</th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {presupuestos.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3 text-xs text-slate-500">{p.fecha_emision}</td>
                    <td className="p-3 font-medium">{p.cliente}</td>
                   <td className="p-3">
  <span className="font-bold text-amber-600 mr-2">
    #{p.folio ? String(p.folio).padStart(3, "0") : "---"}
  </span>
  {p.nombre_proyecto}
</td>

                    <td className="p-3">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                        {p.estado_obra || "Cotizado"}
                      </span>
                    </td>
                    <td className="p-3 text-right font-bold text-slate-800">
                      {formatoCLP(p.total_final || 0)}
                    </td>
                    <td className="p-3 text-center space-x-3">
                      <Link
                        href={`/presupuestos/${p.id}`}
                        className="text-blue-600 hover:underline font-bold"
                      >
                        Ver PDF
                      </Link>
                      <Link
                        href={`/presupuestos/${p.id}/editar`}
                        className="text-amber-600 hover:underline font-bold"
                      >
                        ✏️ Editar
                      </Link>
                    </td>
                  </tr>
                ))}

                {presupuestos.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400 italic text-xs">
                      Aún no hay presupuestos guardados. Haz clic en "+ Nuevo Presupuesto" para empezar.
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
