"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [ordenes, setOrdenes] = useState<any[]>([]);
  const [gastos, setGastos] = useState<any[]>([]);
  const router = useRouter();

  // 1. CANDADO DE SEGURIDAD: Verifica si iniciaste sesión
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router]);

  // 2. CONEXIÓN EN TIEMPO REAL A FIRESTORE (Órdenes y Gastos)
  useEffect(() => {
    if (!user) return;

    const unsubOrdenes = onSnapshot(collection(db, "ordenes"), (snapshot) => {
      setOrdenes(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    const unsubGastos = onSnapshot(collection(db, "taller_gastos"), (snapshot) => {
      setGastos(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubOrdenes();
      unsubGastos();
    };
  }, [user]);

  // 3. BOTÓN DE CIERRE DE SESIÓN
  const handleLogout = async () => {
    if (confirm("¿Seguro que deseas cerrar tu sesión en el taller?")) {
      await signOut(auth);
      router.push("/");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
        Verificando acceso al taller...
      </div>
    );
  }

  // 4. CÁLCULOS FINANCIEROS EN VIVO
  const subtotalNetoTaller = ordenes.reduce((acc, o) => acc + (Number(o.subtotal_neto) || 0), 0);
  const gastosMaterialesYFletes = ordenes.reduce(
    (acc, o) => acc + (Number(o.costo_materiales) || 0) + (Number(o.gasto_logistico) || 0),
    0
  );
  const gastosFijosPagados = gastos
    .filter((g) => g.categoria_gasto === "Cuentas Fijas (Luz, Arriendo)" && g.estado_gasto === "Pagado")
    .reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  const utilidadLimpia = subtotalNetoTaller - gastosMaterialesYFletes - gastosFijosPagados;
  const fondosRecaudados = ordenes.reduce((acc, o) => acc + (Number(o.abono) || 0), 0);
  const saldosPorCobrar = ordenes.reduce((acc, o) => acc + (Number(o.saldo_pendiente) || 0), 0);

  const formatoCLP = (valor: number) =>
    "$" + Math.round(valor).toLocaleString("es-CL");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* BARRA DE NAVEGACIÓN SUPERIOR */}
      <nav className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Logo" className="h-9 w-auto rounded" />
          <span className="font-bold tracking-wide text-amber-400">ELCHALO MUEBLES</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm font-medium mt-2 sm:mt-0">

          <Link href="/dashboard" className="text-white hover:text-amber-400">
            📊 Panel General
          </Link>
          <Link href="/clientes" className="text-white hover:text-amber-400">👥 Clientes</Link>
          <Link href="/insumos" className="text-white hover:text-amber-400">🪵 Catálogo Precios</Link>
          <Link href="/gastos" className="text-amber-400 hover:text-amber-300 font-bold">
            💸 Libro Gastos
          </Link>
          <Link href="/presupuestos/nuevo" className="bg-amber-400 text-slate-900 px-3 py-1.5 rounded-md font-bold hover:bg-amber-500">
            + Nuevo Presupuesto
          </Link>
          <button
            onClick={handleLogout}
            className="text-red-400 border border-red-400/40 bg-red-950/40 px-3 py-1 rounded-full hover:bg-red-900/60 cursor-pointer"
          >
            🚪 Salir
          </button>
        </div>
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto p-6">
        <h1 className="text-xl font-bold text-slate-800 mb-4">
          Resumen Financiero del Taller
        </h1>

        {/* LAS 5 TARJETAS CON EXPLICACIÓN AL PASAR EL MOUSE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <div
            title="💸 ¿Qué significa? Es la suma de todo el dinero de los proyectos en fabricación, pero ANTES de sumarle el IVA (19%). Es tu base financiera real de ventas en el taller."
            className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-blue-500 cursor-help"
          >
            <h3 className="text-xs font-bold text-slate-500 uppercase">Subtotal Neto en Taller ❓</h3>
            <p className="text-2xl font-bold text-slate-800 mt-2">{formatoCLP(subtotalNetoTaller)}</p>
          </div>

          <div
            title="🛒 ¿Qué significa? Es el dinero que gastaste en comprar materiales (melaminas, tapacantos, herrajes) y en las bencinas de la camioneta para ir a la barraca o entregarle al cliente."
            className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-red-500 cursor-help"
          >
            <h3 className="text-xs font-bold text-slate-500 uppercase">Gastos Operacionales ❓</h3>
            <p className="text-2xl font-bold text-orange-700 mt-2">{formatoCLP(gastosMaterialesYFletes)}</p>
          </div>

          <div
            title="💰 ¿Qué significa? ¡Tu ganancia real! Es el dinero que te queda libre en el bolsillo después de haber restado el costo de los materiales, los fletes y las cuentas fijas de luz o arriendo ya pagadas."
            className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-emerald-500 cursor-help"
          >
            <h3 className="text-xs font-bold text-slate-500 uppercase">Utilidad Limpia ✨ ❓</h3>
            <p className="text-2xl font-bold text-emerald-600 mt-2">{formatoCLP(utilidadLimpia)}</p>
          </div>

          <div
            title="📥 ¿Qué significa? Es el dinero en efectivo o transferencia que YA entró físicamente a tu cuenta corriente como abono inicial. Dinero líquido disponible para comprar tableros."
            className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-purple-600 cursor-help"
          >
            <h3 className="text-xs font-bold text-slate-500 uppercase">Fondos Recaudados ❓</h3>
            <p className="text-2xl font-bold text-purple-700 mt-2">{formatoCLP(fondosRecaudados)}</p>
          </div>

          <div
            title="⚠️ ¿Qué significa? Es la plata que todavía te deben los clientes. Dinero que vas a cobrar una vez que termines, despaches e instales los muebles en sus casas."
            className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-amber-500 cursor-help"
          >
            <h3 className="text-xs font-bold text-slate-500 uppercase">Saldos por Cobrar ❓</h3>
            <p className="text-2xl font-bold text-amber-700 mt-2">{formatoCLP(saldosPorCobrar)}</p>
          </div>
        </div>

        {/* LISTADO DE PROYECTOS / ÓRDENES */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4">
            📋 Proyectos y Cotizaciones Activas
          </h2>

          {ordenes.length === 0 ? (
            <p className="text-sm text-slate-400 italic text-center py-8">
              Aún no hay proyectos registrados en Firebase. Haz clic en "+ Nuevo Presupuesto" para crear el primero.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                    <th className="p-3">Cliente / Proyecto</th>
                    <th className="p-3">Total Obra</th>
                    <th className="p-3">Abonado</th>
                    <th className="p-3">Por Cobrar</th>
                    <th className="p-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenes.map((o) => (
                    <tr key={o.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3">
                        <span className="font-bold block text-slate-800">{o.cliente}</span>
                        <span className="text-xs text-slate-500">{o.nombre_proyecto}</span>
                      </td>
                      <td className="p-3 font-bold">{formatoCLP(o.total_final || 0)}</td>
                      <td className="p-3 text-emerald-600 font-medium">{formatoCLP(o.abono || 0)}</td>
                      <td className="p-3 text-amber-700 font-medium">{formatoCLP(o.saldo_pendiente || 0)}</td>
                      <td className="p-3 text-center">
                        <Link
                          href={`/presupuestos/${o.id}`}
                          className="bg-slate-800 text-white px-3 py-1 rounded text-xs font-bold hover:bg-slate-700"
                        >
                          Ver / PDF
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
