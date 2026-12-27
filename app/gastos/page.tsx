"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function GastosPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [gastos, setGastos] = useState<any[]>([]);
  const [filtro, setFiltro] = useState("TODOS"); // TODOS | PENDIENTES | CREDITO
  const router = useRouter();

  // Campos del formulario
  const [item, setItem] = useState("");
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("Materiales / Insumos");
  const [formaPago, setFormaPago] = useState("Efectivo / Débito");
  const [estado, setEstado] = useState("Pagado");
  const [guardando, setGuardando] = useState(false);

  // 1. CANDADO DE SEGURIDAD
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

  // 2. ESCUCHA EN TIEMPO REAL DE FIRESTORE
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "taller_gastos"), orderBy("creado_en", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setGastos(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  // 3. GUARDAR NUEVO GASTO
  const handleAgregarGasto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item.trim() || Number(monto) <= 0) return;

    setGuardando(true);
    try {
      await addDoc(collection(db, "taller_gastos"), {
        item: item.trim(),
        monto: Number(monto),
        categoria_gasto: categoria,
        forma_pago: formaPago,
        estado_gasto: estado,
        fecha_texto: new Date().toLocaleDateString("es-CL"),
        creado_en: serverTimestamp(),
      });
      setItem("");
      setMonto("");
    } catch (error) {
      alert("Error al guardar el gasto en Firebase.");
    } finally {
      setGuardando(false);
    }
  };

  // 4. SALDAR CUENTA PENDIENTE EN 1 CLIC
  const handleSaldar = async (id: string) => {
    if (!confirm("¿Confirmas que acabas de pagar esta cuenta de forma real?")) return;
    await updateDoc(doc(db, "taller_gastos", id), {
      estado_gasto: "Pagado",
    });
  };

  // 5. ELIMINAR GASTO
  const handleEliminar = async (id: string) => {
    if (!confirm("¿Seguro que deseas eliminar este registro?")) return;
    await deleteDoc(doc(db, "taller_gastos", id));
  };

  const handleLogout = async () => {
    if (confirm("¿Seguro que deseas cerrar sesión?")) {
      await signOut(auth);
      router.push("/");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando libro contable...
      </div>
    );
  }

  // CÁLCULOS DE TARJETAS SUPERIORES
  const totalPorPagar = gastos
    .filter((g) => g.estado_gasto === "Pendiente")
    .reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  const totalPagadosReales = gastos
    .filter((g) => g.estado_gasto === "Pagado")
    .reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  // FILTRADO DE LA TABLA
  const gastosFiltrados = gastos.filter((g) => {
    if (filtro === "PENDIENTES") return g.estado_gasto === "Pendiente";
    if (filtro === "CREDITO") return g.forma_pago === "Tarjeta de Crédito";
    return true;
  });

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* MENÚ SUPERIOR */}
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
          <Link href="/gastos" className="text-amber-400 font-bold">
            💸 Libro Gastos
          </Link>
          <Link
            href="/presupuestos/nuevo"
            className="bg-amber-400 text-slate-900 px-3 py-1.5 rounded-md font-bold hover:bg-amber-500"
          >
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

      {/* CONTENIDO EN 2 COLUMNAS */}
      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* COLUMNA IZQUIERDA: FORMULARIO */}
        <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-amber-400 h-fit">
          <h2 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4">
            💸 Registrar Egreso / Cuenta
          </h2>

          <form onSubmit={handleAgregarGasto} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Descripción del Gasto:
              </label>
              <input
                type="text"
                placeholder="Ej: Fresa Router 1/4, Cuenta de Luz"
                value={item}
                onChange={(e) => setItem(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Monto Total ($ CLP):
              </label>
              <input
                type="number"
                placeholder="Ej: 45000"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
                min={1}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Clasificación:
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="Materiales / Insumos">📦 Materiales / Insumos sueltos</option>
                <option value="Máquinas / Herramientas">🛠️ Máquinas, Fresas o Brocas</option>
                <option value="Cuentas Fijas (Luz, Arriendo)">💡 Cuentas Fijas (Luz, Agua, Arriendo)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Método de Pago:
              </label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="Efectivo / Débito">💵 Efectivo Líquido / Débito</option>
                <option value="Tarjeta de Crédito">💳 Tarjeta de Crédito (Banco)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Estado del Gasto:
              </label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="Pagado">🟢 Pagado Inmediato</option>
                <option value="Pendiente">🔴 Pendiente por Pagar</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3 bg-slate-900 text-amber-400 font-bold text-sm rounded-md hover:bg-slate-800 transition cursor-pointer"
            >
              {guardando ? "Guardando..." : "💾 Guardar Registro en Nube"}
            </button>
          </form>
        </div>
        {/* COLUMNA DERECHA: BALANCES E HISTORIAL */}
        <div className="lg:col-span-2 space-y-6">
          {/* TARJETAS DE BALANCE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-red-500">
              <span className="text-xs font-bold text-slate-500 uppercase">
                ⚠️ Total Cuentas por Pagar
              </span>
              <p className="text-2xl font-bold text-red-700 mt-1">{formatoCLP(totalPorPagar)}</p>
              <span className="text-[11px] text-red-800 block mt-1">
                🔴 Deudas de luz o crédito aún sin salida real de caja.
              </span>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-emerald-500">
              <span className="text-xs font-bold text-slate-500 uppercase">
                💸 Total Gastos Pagados
              </span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {formatoCLP(totalPagadosReales)}
              </p>
              <span className="text-[11px] text-emerald-800 block mt-1">
                🟢 Egresos saldados reales (cuentas fijas ya descontadas).
              </span>
            </div>
          </div>

          {/* HISTORIAL DIARIO */}
          <div className="bg-white p-6 rounded-xl shadow-sm">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 mb-4 gap-2">
              <h2 className="text-base font-bold text-slate-800">
                📜 Historial Diario de Egresos
              </h2>

              {/* BOTONES DE FILTRO RÁPIDO */}
              <div className="flex gap-1.5 text-xs">
                <button
                  onClick={() => setFiltro("TODOS")}
                  className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                    filtro === "TODOS"
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setFiltro("PENDIENTES")}
                  className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                    filtro === "PENDIENTES"
                      ? "bg-red-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  🔴 Pendientes
                </button>
                <button
                  onClick={() => setFiltro("CREDITO")}
                  className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                    filtro === "CREDITO"
                      ? "bg-amber-500 text-slate-900"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  💳 Crédito
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                    <th className="p-3">Gasto / Fecha</th>
                    <th className="p-3">Pago</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3">Monto</th>
                    <th className="p-3 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {gastosFiltrados.map((g) => (
                    <tr key={g.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3">
                        <span className="font-bold block text-slate-800">{g.item}</span>
                        <span className="text-xs text-slate-400">
                          {g.categoria_gasto} • {g.fecha_texto}
                        </span>
                      </td>
                      <td className="p-3 text-xs">
                        {g.forma_pago === "Tarjeta de Crédito" ? (
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
                            💳 Crédito
                          </span>
                        ) : (
                          <span className="text-slate-600">💵 Débito</span>
                        )}
                      </td>
                      <td className="p-3 text-xs">
                        {g.estado_gasto === "Pendiente" ? (
                          <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded font-bold">
                            🔴 Pendiente
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-bold">
                            🟢 Pagado
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-bold text-slate-800">
                        {formatoCLP(g.monto)}
                      </td>
                      <td className="p-3 text-center space-x-2">
                        {g.estado_gasto === "Pendiente" && (
                          <button
                            onClick={() => handleSaldar(g.id)}
                            className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                          >
                            ✓ Saldar
                          </button>
                        )}
                        <button
                          onClick={() => handleEliminar(g.id)}
                          className="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer"
                          title="Eliminar"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                  {gastosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-400 italic text-xs">
                        No hay egresos registrados en esta vista.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
