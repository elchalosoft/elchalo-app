"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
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
import Navbar from "../../components/Navbar";

interface ApunteProyecto {
  id: string;
  titulo: string;
  contenido: string;
  orden_id?: string;
  orden_nombre?: string;
  actualizado_en?: string;
}

export default function ApuntesTallerPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [apuntes, setApuntes] = useState<ApunteProyecto[]>([]);
  const [ordenes, setOrdenes] = useState<any[]>([]);

  const [activoId, setActivoId] = useState<string>("");
  const [tituloEdit, setTituloEdit] = useState("");
  const [contenidoEdit, setContenidoEdit] = useState("");
  const [ordenVinculadaId, setOrdenVinculadaId] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState(false);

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

    const qApuntes = query(collection(db, "apuntes_taller"), orderBy("creado_en", "desc"));
    const unsubApuntes = onSnapshot(qApuntes, (snap) => {
      const lista = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ApunteProyecto, "id">),
      }));
      setApuntes(lista);

      if (lista.length > 0 && !activoId) {
        setActivoId(lista[0].id);
        setTituloEdit(lista[0].titulo);
        setContenidoEdit(lista[0].contenido);
        setOrdenVinculadaId(lista[0].orden_id || "");
      }
    });

    const qOrdenes = query(collection(db, "ordenes"), orderBy("creado_en", "desc"));
    const unsubOrdenes = onSnapshot(qOrdenes, (snap) => {
      setOrdenes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubApuntes();
      unsubOrdenes();
    };
  }, [user, activoId]);

  const seleccionarApunte = (item: ApunteProyecto) => {
    setActivoId(item.id);
    setTituloEdit(item.titulo);
    setContenidoEdit(item.contenido);
    setOrdenVinculadaId(item.orden_id || "");
  };

  const handleCrearNuevo = async () => {
    const nombre = prompt("Nombre de la Hoja o Proyecto:", "Nuevo Proyecto / Medidas");
    if (!nombre || !nombre.trim()) return;

    const docRef = await addDoc(collection(db, "apuntes_taller"), {
      titulo: nombre.trim(),
      contenido: "",
      orden_id: "",
      orden_nombre: "",
      actualizado_en: new Date().toLocaleDateString("es-CL"),
      creado_en: serverTimestamp(),
    });

    setActivoId(docRef.id);
    setTituloEdit(nombre.trim());
    setContenidoEdit("");
    setOrdenVinculadaId("");
  };

  const handleGuardar = async () => {
    if (!activoId) return;
    setGuardando(true);

    const ordenElegida = ordenes.find((o) => o.id === ordenVinculadaId);
    const nombreOrdenTexto = ordenElegida
      ? `#${ordenElegida.folio ? String(ordenElegida.folio).padStart(3, "0") : "---"} - ${
          ordenElegida.nombre_proyecto
        } (${ordenElegida.cliente})`
      : "";

    await updateDoc(doc(db, "apuntes_taller", activoId), {
      titulo: tituloEdit.trim() || "Sin título",
      contenido: contenidoEdit,
      orden_id: ordenVinculadaId,
      orden_nombre: nombreOrdenTexto,
      actualizado_en: new Date().toLocaleDateString("es-CL"),
    });

    setGuardando(false);
    alert("✅ Apunte guardado y vinculado.");
  };

  const handleEliminar = async () => {
    if (!activoId) return;
    if (!confirm(`¿Eliminar la hoja "${tituloEdit}"?`)) return;
    await deleteDoc(doc(db, "apuntes_taller", activoId));
    setActivoId("");
    setTituloEdit("");
    setContenidoEdit("");
    setOrdenVinculadaId("");
  };

  const apuntesFiltrados = apuntes.filter((a) => {
    const q = busqueda.toLowerCase();
    return (
      !q ||
      a.titulo.toLowerCase().includes(q) ||
      a.contenido.toLowerCase().includes(q) ||
      (a.orden_nombre || "").toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando cuaderno de proyectos...
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              📐 Apuntes, Despieces y Medidas por Proyecto
            </h1>
            <p className="text-xs text-slate-500">
              Pega cada hoja de Numbers y vincúlala con su presupuesto u orden de taller.
            </p>
          </div>

          <button
            onClick={handleCrearNuevo}
            className="bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs px-4 py-2.5 rounded-lg cursor-pointer shadow"
          >
            + Nueva Hoja / Proyecto
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* COLUMNA IZQUIERDA: LISTA DE HOJAS */}
          <div className="bg-white p-4 rounded-xl shadow-sm border-t-4 border-amber-400 h-fit space-y-3">
            <input
              type="text"
              placeholder="🔍 Buscar medida, cliente u obra..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded-md text-xs"
            />

            <div className="space-y-1.5 max-h-[520px] overflow-y-auto">
              {apuntesFiltrados.map((item) => (
                <button
                  key={item.id}
                  onClick={() => seleccionarApunte(item)}
                  className={`w-full text-left p-2.5 rounded-lg text-xs transition cursor-pointer border ${
                    item.id === activoId
                      ? "bg-slate-900 text-amber-400 border-slate-900 font-bold"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50"
                  }`}
                >
                  <div className="truncate">{item.titulo}</div>
                  {item.orden_nombre && (
                    <div
                      className={`text-[10px] truncate mt-0.5 ${
                        item.id === activoId ? "text-emerald-300" : "text-emerald-700 font-medium"
                      }`}
                    >
                      🔗 {item.orden_nombre}
                    </div>
                  )}
                </button>
              ))}

              {apuntesFiltrados.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-6">
                  No hay hojas guardadas aún.
                </p>
              )}
            </div>
          </div>

          {/* COLUMNA DERECHA (3/4): EDITOR Y VINCULACIÓN */}
          <div className="lg:col-span-3 bg-white p-6 rounded-xl shadow-sm border-t-4 border-slate-800">
            {activoId ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <input
                    type="text"
                    value={tituloEdit}
                    onChange={(e) => setTituloEdit(e.target.value)}
                    placeholder="Título del proyecto u hoja..."
                    className="text-lg font-bold text-slate-900 border-b border-transparent focus:border-amber-400 outline-none flex-1 min-w-[200px]"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGuardar}
                      disabled={guardando}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-md cursor-pointer"
                    >
                      {guardando ? "Guardando..." : "💾 Guardar Cambios"}
                    </button>
                    <button
                      type="button"
                      onClick={handleEliminar}
                      className="bg-red-100 hover:bg-red-200 text-red-700 font-bold text-xs px-3 py-2 rounded-md cursor-pointer"
                      title="Eliminar esta hoja"
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                {/* SELECTOR PARA VINCULAR CON UNA OBRA DEL TALLER */}
                <div className="bg-amber-50/70 border border-amber-200 p-3 rounded-lg flex flex-wrap items-center justify-between gap-3">
                  <div className="flex-1 min-w-[240px]">
                    <label className="block text-[11px] font-bold text-amber-900 uppercase mb-1">
                      🔗 Vincular este apunte a un Presupuesto / Obra:
                    </label>
                    <select
                      value={ordenVinculadaId}
                      onChange={(e) => setOrdenVinculadaId(e.target.value)}
                      className="w-full p-2 border border-amber-300 rounded-md text-xs bg-white font-medium"
                    >
                      <option value="">-- Apunte general (sin obra vinculada) --</option>
                      {ordenes.map((o) => (
                        <option key={o.id} value={o.id}>
                          #{o.folio ? String(o.folio).padStart(3, "0") : "---"} · {o.nombre_proyecto} ({o.cliente})
                        </option>
                      ))}
                    </select>
                  </div>

                  {ordenVinculadaId && (
                    <Link
                      href={`/presupuestos/${ordenVinculadaId}/taller`}
                      className="bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs px-3.5 py-2 rounded-md whitespace-nowrap"
                    >
                      🪚 Ver Hoja de Taller →
                    </Link>
                  )}
                </div>

                <textarea
                  rows={18}
                  value={contenidoEdit}
                  onChange={(e) => setContenidoEdit(e.target.value)}
                  placeholder="Selecciona todo en tu hoja de Numbers (Cmd + A, Cmd + C) y pégalo aquí (Cmd + V)..."
                  className="w-full p-4 border border-slate-300 rounded-lg text-sm font-mono leading-relaxed bg-slate-50/50 focus:bg-white outline-none"
                />
              </div>
            ) : (
              <div className="py-20 text-center text-slate-400 space-y-3">
                <p className="text-sm font-bold">
                  Selecciona una hoja a la izquierda o crea una nueva para pegar tus datos de Numbers.
                </p>
                <button
                  onClick={handleCrearNuevo}
                  className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs px-4 py-2 rounded-md cursor-pointer"
                >
                  + Crear mi primera hoja
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
