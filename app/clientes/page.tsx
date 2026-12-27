"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  addDoc,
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

export default function ClientesPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [clientes, setClientes] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const router = useRouter();

  // Campos del formulario de cliente
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("569");
  const [sector, setSector] = useState("");
  const [kmAprox, setKmAprox] = useState(10);
  const [notas, setNotas] = useState("");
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

  // 2. ESCUCHA EN TIEMPO REAL DE LA COLECCIÓN "clientes"
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "clientes"), orderBy("nombre", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setClientes(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  // 3. GUARDAR NUEVO CLIENTE
  const handleAgregarCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    setGuardando(true);
    try {
      await addDoc(collection(db, "clientes"), {
        nombre: nombre.trim(),
        telefono: telefono.trim() || "569",
        sector: sector.trim() || "Chonchi / Alrededores",
        km_aprox: Number(kmAprox) || 0,
        notas: notas.trim(),
        creado_en: serverTimestamp(),
      });
      setNombre("");
      setTelefono("569");
      setSector("");
      setKmAprox(10);
      setNotas("");
    } catch (error) {
      alert("Error al guardar el cliente en Firebase.");
    } finally {
      setGuardando(false);
    }
  };

  // 4. ELIMINAR CLIENTE
  const handleEliminar = async (id: string, nombreCliente: string) => {
    if (!confirm(`¿Seguro que deseas eliminar a "${nombreCliente}" del directorio?`)) return;
    await deleteDoc(doc(db, "clientes", id));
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
        Cargando directorio de clientes...
      </div>
    );
  }

  const clientesFiltrados = clientes.filter(
    (c) =>
      c.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      c.sector?.toLowerCase().includes(busqueda.toLowerCase()) ||
      c.telefono?.includes(busqueda)
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      {/* MENÚ SUPERIOR UNIFICADO */}
      <nav className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="Logo" className="h-9 w-auto rounded" />
          <span className="font-bold tracking-wide text-amber-400">ELCHALO MUEBLES</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm font-medium mt-2 sm:mt-0">
          <Link href="/dashboard" className="text-white hover:text-amber-400">
            📊 Panel General
          </Link>
          <Link href="/clientes" className="text-amber-400 font-bold">
            👥 Clientes
          </Link>
          <Link href="/insumos" className="text-white hover:text-amber-400">🪵 Catálogo Precios</Link>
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
        {/* COLUMNA IZQUIERDA: FORMULARIO NUEVO CLIENTE */}
        <div className="bg-white p-6 rounded-xl shadow-sm border-t-4 border-amber-400 h-fit">
          <h2 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4">
            👤 Registrar Nuevo Cliente
          </h2>

          <form onSubmit={handleAgregarCliente} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Nombre Completo o Empresa:
              </label>
              <input
                type="text"
                placeholder="Ej: María Soto / Cabañas del Sur"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Sector / Dirección:
                </label>
                <input
                  type="text"
                  placeholder="Ej: Chonchi Centro / Castro"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Km desde Taller:
                </label>
                <input
                  type="number"
                  min={0}
                  value={kmAprox}
                  onChange={(e) => setKmAprox(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Notas / Referencias (Opcional):
              </label>
              <input
                type="text"
                placeholder="Ej: Casa portón verde, segundo piso"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3 bg-slate-900 text-amber-400 font-bold text-sm rounded-md hover:bg-slate-800 transition cursor-pointer"
            >
              {guardando ? "Guardando..." : "💾 Guardar en Directorio"}
            </button>
          </form>
        </div>
        {/* COLUMNA DERECHA: BUSCADOR Y DIRECTORIO */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border-t-4 border-blue-500 h-fit">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
            <h2 className="text-base font-bold text-slate-800">
              📇 Cartera de Clientes ({clientes.length})
            </h2>

            <input
              type="text"
              placeholder="🔍 Buscar por nombre, sector o teléfono..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full sm:w-64 p-2 border border-slate-300 rounded-md text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                  <th className="p-3">Cliente / Referencia</th>
                  <th className="p-3">Sector / Distancia</th>
                  <th className="p-3">Contacto</th>
                  <th className="p-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3">
                      <span className="font-bold text-slate-800 block">{c.nombre}</span>
                      {c.notas && (
                        <span className="text-[11px] text-slate-500 block">📝 {c.notas}</span>
                      )}
                    </td>
                    <td className="p-3 text-xs">
                      <span className="font-medium text-slate-700 block">📍 {c.sector}</span>
                      <span className="text-slate-400">{c.km_aprox || 0} km ida</span>
                    </td>
                    <td className="p-3 text-xs">
                      <a
                        href={`https://wa.me{c.telefono?.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 font-bold hover:underline"
                      >
                        💬 +{c.telefono}
                      </a>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          href={`/presupuestos/nuevo?clienteId=${c.id}`}
                          className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-2.5 py-1 rounded text-xs font-bold"
                        >
                          + Cotizar
                        </Link>
                        <button
                          onClick={() => handleEliminar(c.id, c.nombre)}
                          className="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer"
                          title="Eliminar"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {clientesFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center py-8 text-slate-400 italic text-xs">
                      No se encontraron clientes registrados. Agrega el primero a la izquierda.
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
