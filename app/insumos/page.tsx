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

export default function InsumosPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [insumos, setInsumos] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const router = useRouter();

  // Campos del formulario
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("Tableros y Melaminas");
  const [unidad, setUnidad] = useState("Plancha");
  const [precioUnitario, setPrecioUnitario] = useState("");
  const [guardando, setGuardando] = useState(false);

  // 1. CANDADO DE SEGURIDAD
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

  // 2. ESCUCHA EN TIEMPO REAL DE LA COLECCIÓN "insumos"
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "insumos"), orderBy("nombre", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setInsumos(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  // 3. GUARDAR NUEVO INSUMO EN EL CATÁLOGO
  const handleAgregarInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || Number(precioUnitario) <= 0) return;

    setGuardando(true);
    try {
      await addDoc(collection(db, "insumos"), {
        nombre: nombre.trim(),
        categoria,
        unidad,
        precio_unitario: Number(precioUnitario),
        actualizado_en: new Date().toLocaleDateString("es-CL"),
        creado_en: serverTimestamp(),
      });
      setNombre("");
      setPrecioUnitario("");
    } catch (error) {
      alert("Error al guardar el insumo en Firebase.");
    } finally {
      setGuardando(false);
    }
  };

  // 4. ACTUALIZAR PRECIO RÁPIDO SI SUBIÓ EN LA BARRACA
  const handleEditarPrecio = async (id: string, nombreItem: string, precioActual: number) => {
    const nuevoValor = prompt(`Nuevo precio unitario ($ CLP) para "${nombreItem}":`, String(precioActual));
    if (!nuevoValor || isNaN(Number(nuevoValor)) || Number(nuevoValor) <= 0) return;

    await updateDoc(doc(db, "insumos", id), {
      precio_unitario: Number(nuevoValor),
      actualizado_en: new Date().toLocaleDateString("es-CL"),
    });
  };

  // 5. ELIMINAR INSUMO
  const handleEliminar = async (id: string, nombreItem: string) => {
    if (!confirm(`¿Seguro que deseas quitar "${nombreItem}" del catálogo?`)) return;
    await deleteDoc(doc(db, "insumos", id));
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
        Cargando catálogo de materiales...
      </div>
    );
  }

  const insumosFiltrados = insumos.filter(
    (item) =>
      item.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      item.categoria?.toLowerCase().includes(busqueda.toLowerCase())
  );

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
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
          <Link href="/clientes" className="text-white hover:text-amber-400">
            👥 Clientes
          </Link>
          <Link href="/insumos" className="text-amber-400 font-bold">
            🪵 Catálogo Precios
          </Link>
          <Link href="/gastos" className="text-white hover:text-amber-400">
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
        {/* COLUMNA IZQUIERDA: AGREGAR MATERIAL */}
        <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-amber-400 h-fit">
          <h2 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4">
            🪵 Guardar Material o Herraje
          </h2>

          <form onSubmit={handleAgregarInsumo} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Nombre del Material / Insumo:
              </label>
              <input
                type="text"
                placeholder="Ej: Melamina Blanca 18mm (2.44x1.83)"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Categoría:
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="Tableros y Melaminas">🪵 Tableros y Melaminas</option>
                <option value="Tapacantos y Revestimientos">📏 Tapacantos y Revestimientos</option>
                <option value="Herrajes (Bisagras / Correderas)">🔩 Herrajes (Bisagras / Correderas)</option>
                <option value="Tornillería y Pegamentos">🧰 Tornillería, Tarugos y Pegamentos</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Formato Venta:
                </label>
                <select
                  value={unidad}
                  onChange={(e) => setUnidad(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-md text-sm bg-white"
                >
                  <option value="Plancha">Plancha</option>
                  <option value="Par">Par (Correderas)</option>
                  <option value="Unidad">Unidad</option>
                  <option value="Metro">Metro Lineal</option>
                  <option value="Caja">Caja / Tarro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Precio Referencia ($):
                </label>
                <input
                  type="number"
                  placeholder="Ej: 38900"
                  min={1}
                  value={precioUnitario}
                  onChange={(e) => setPrecioUnitario(e.target.value)}
                  required
                  className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3 bg-slate-900 text-amber-400 font-bold text-sm rounded-md hover:bg-slate-800 transition cursor-pointer"
            >
              {guardando ? "Guardando..." : "💾 Guardar en Catálogo"}
            </button>
          </form>
        </div>
        {/* COLUMNA DERECHA: LISTA MAESTRA DE PRECIOS */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border-t-4 border-blue-500 h-fit">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
            <h2 className="text-base font-bold text-slate-800">
              📋 Lista Maestra de Precios ({insumos.length})
            </h2>

            <input
              type="text"
              placeholder="🔍 Filtrar tablero, bisagra o categoría..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full sm:w-64 p-2 border border-slate-300 rounded-md text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                  <th className="p-3">Material / Categoría</th>
                  <th className="p-3">Formato</th>
                  <th className="p-3 text-right">Precio Unit.</th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {insumosFiltrados.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3">
                      <span className="font-bold text-slate-800 block">{item.nombre}</span>
                      <span className="text-[11px] text-slate-500">
                        {item.categoria} · Act: {item.actualizado_en || "Hoy"}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-slate-600">{item.unidad}</td>
                    <td className="p-3 text-right font-bold text-emerald-700">
                      {formatoCLP(item.precio_unitario)}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() =>
                            handleEditarPrecio(item.id, item.nombre, item.precio_unitario)
                          }
                          className="bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 px-2.5 py-1 rounded text-xs font-bold cursor-pointer"
                          title="Actualizar precio si subió en barraca"
                        >
                          ✏️ Precio
                        </button>
                        <button
                          onClick={() => handleEliminar(item.id, item.nombre)}
                          className="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer"
                          title="Eliminar"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {insumosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center py-8 text-slate-400 italic text-xs">
                      Aún no tienes materiales guardados en tu catálogo. Agrega el primero a la izquierda.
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
