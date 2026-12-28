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
import Navbar from "../../components/Navbar";

interface ApunteProyecto {
  id: string;
  titulo: string;
  contenido: string;
  actualizado_en?: string;
}

export default function ApuntesTallerPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [apuntes, setApuntes] = useState<ApunteProyecto[]>([]);
  const [activoId, setActivoId] = useState<string>("");
  const [tituloEdit, setTituloEdit] = useState("");
  const [contenidoEdit, setContenidoEdit] = useState("");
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
    const q = query(collection(db, "apuntes_taller"), orderBy("creado_en", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const lista = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ApunteProyecto, "id">),
      }));
      setApuntes(lista);

      if (lista.length > 0 && !activoId) {
        setActivoId(lista[0].id);
        setTituloEdit(lista[0].titulo);
        setContenidoEdit(lista[0].contenido);
      }
    });
    return () => unsub();
  }, [user, activoId]);

  const seleccionarApunte = (item: ApunteProyecto) => {
    setActivoId(item.id);
    setTituloEdit(item.titulo);
    setContenidoEdit(item.contenido);
  };

  const handleCrearNuevo = async () => {
    const nombre = prompt("Nombre del Proyecto o Hoja de Medidas:", "Nuevo Proyecto / Medidas");
    if (!nombre || !nombre.trim()) return;

    const docRef = await addDoc(collection(db, "apuntes_taller"), {
      titulo: nombre.trim(),
      contenido: "",
      actualizado_en: new Date().toLocaleDateString("es-CL"),
      creado_en: serverTimestamp(),
    });

    setActivoId(docRef.id);
    setTituloEdit(nombre.trim());
    setContenidoEdit("");
  };

  const handleGuardar = async () => {
    if (!activoId) return;
    setGuardando(true);
    const fechaHoy = new Date().toLocaleDateString("es-CL");
    await updateDoc(doc(db, "apuntes_taller", activoId), {
      titulo: tituloEdit.trim() || "Sin título",
      contenido: contenidoEdit,
      actualizado_en: fechaHoy,
    });
    setGuardando(false);
    alert("✅ Apunte guardado en la nube.");
  };

  const handleEliminar = async () => {
    if (!activoId) return;
    if (!confirm(`¿Eliminar la hoja "${tituloEdit}"?`)) return;
    await deleteDoc(doc(db, "apuntes_taller", activoId));
    setActivoId("");
    setTituloEdit("");
    setContenidoEdit("");
  };

  const apuntesFiltrados = apuntes.filter((a) => {
    const q = busqueda.toLowerCase();
    return (
      !q ||
      a.titulo.toLowerCase().includes(q) ||
      a.contenido.toLowerCase().includes(q)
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
              Pega aquí cada hoja de tu Numbers para tener tus medidas y cálculos siempre a mano en el taller.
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
          {/* COLUMNA IZQUIERDA: LISTA DE HOJAS / PROYECTOS */}
          <div className="bg-white p-4 rounded-xl shadow-sm border-t-4 border-amber-400 h-fit space-y-3">
            <input
              type="text"
              placeholder="🔍 Buscar medida o proyecto..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded-md text-xs"
            />

            <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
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
                  {item.actualizado_en && (
                    <div
                      className={`text-[10px] mt-0.5 ${
                        item.id === activoId ? "text-slate-400" : "text-slate-400"
                      }`}
                    >
                      Editado: {item.actualizado_en}
                    </div>
                  )}
                </button>
              ))}

              {apuntesFiltrados.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-6">
                  No hay hojas guardadas aún. Haz clic en "+ Nueva Hoja / Proyecto".
                </p>
              )}
            </div>
          </div>

          {/* COLUMNA DERECHA (3/4): EDITOR LIBRE PARA PEGAR DESDE NUMBERS */}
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

                <textarea
                  rows={18}
                  value={contenidoEdit}
                  onChange={(e) => setContenidoEdit(e.target.value)}
                  placeholder="Selecciona todo en una hoja de tu Numbers (Cmd + A, Cmd + C) y pégalo aquí (Cmd + V). Puedes anotar medidas de cortes, despieces, herrajes o cálculos..."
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
