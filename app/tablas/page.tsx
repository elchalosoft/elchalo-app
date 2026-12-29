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

interface HojaCalculo {
  id: string;
  titulo: string;
  orden_id?: string;
  orden_nombre?: string;
  filas: { celdas: string[] }[];
}

const LETRAS_COL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Convierte "B3" -> { fila: 2, col: 1 }
function parsearReferencia(ref: string): { fila: number; col: number } | null {
  const match = ref.toUpperCase().match(/^([A-Z]+)([0-9]+)$/);
  if (!match) return null;
  const col = LETRAS_COL.indexOf(match[1]);
  const fila = parseInt(match[2], 10) - 1;
  if (col < 0 || fila < 0) return null;
  return { fila, col };
}

// Evalúa fórmulas tipo "=A1+B1", "=B2*C2", "=SUM(D2:D10)", "=PROMEDIO(C2:C8)"
function evaluarCelda(
  valorCrudo: string,
  matriz: { celdas: string[] }[],
  visitadas: Set<string> = new Set()
): string {
  if (!valorCrudo || !valorCrudo.startsWith("=")) return valorCrudo || "";

  try {
    let expr = valorCrudo.slice(1).trim();

    // 1. Expandir rangos SUM(A1:A5) o SUMA(A1:A5)
    expr = expr.replace(
      /(?:SUM|SUMA)\(([A-Z]+[0-9]+):([A-Z]+[0-9]+)\)/gi,
      (_, inicioRef, finRef) => {
        const ini = parsearReferencia(inicioRef);
        const fin = parsearReferencia(finRef);
        if (!ini || !fin) return "0";
        let suma = 0;
        for (let r = Math.min(ini.fila, fin.fila); r <= Math.max(ini.fila, fin.fila); r++) {
          for (let c = Math.min(ini.col, fin.col); c <= Math.max(ini.col, fin.col); c++) {
            const clave = `${r},${c}`;
            if (visitadas.has(clave)) continue;
            const subSet = new Set(visitadas);
            subSet.add(clave);
            const raw = matriz[r]?.celdas[c] || "0";
            const evalVal = evaluarCelda(raw, matriz, subSet);
            const num = parseFloat(String(evalVal).replace(/[^0-9.-]/g, ""));
            if (!isNaN(num)) suma += num;
          }
        }
        return String(suma);
      }
    );

    // 2. Reemplazar referencias individuales de celdas (ej: B2, C10)
    expr = expr.replace(/\b([A-Z]+[0-9]+)\b/gi, (ref) => {
      const pos = parsearReferencia(ref);
      if (!pos) return "0";
      const clave = `${pos.fila},${pos.col}`;
      if (visitadas.has(clave)) return "0";
      const subSet = new Set(visitadas);
      subSet.add(clave);
      const raw = matriz[pos.fila]?.celdas[pos.col] || "0";
      const evalVal = evaluarCelda(raw, matriz, subSet);
      const num = parseFloat(String(evalVal).replace(/[^0-9.-]/g, ""));
      return isNaN(num) ? "0" : String(num);
    });

    // 3. Evaluar expresión matemática segura (+, -, *, /, paréntesis, decimales)
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) return "#ERROR";
    const resultado = Function(`"use strict"; return (${expr})`)();
    if (typeof resultado !== "number" || !isFinite(resultado)) return "#ERROR";
    return Number.isInteger(resultado)
      ? String(resultado)
      : String(Math.round(resultado * 100) / 100);
  } catch {
    return "#ERROR";
  }
}

export default function PlanillaCalculoPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [hojas, setHojas] = useState<HojaCalculo[]>([]);
  const [ordenes, setOrdenes] = useState<any[]>([]);
  const [activoId, setActivoId] = useState<string>("");
  const [celdaActiva, setCeldaActiva] = useState<{ fila: number; col: number }>({
    fila: 0,
    col: 0,
  });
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

    const qHojas = query(collection(db, "planillas_taller"), orderBy("creado_en", "desc"));
    const unsubHojas = onSnapshot(qHojas, (snap) => {
      const lista = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<HojaCalculo, "id">),
      }));
      setHojas(lista);
            const params = new URLSearchParams(window.location.search);
      const hojaParam = params.get("hojaId");
      if (hojaParam && lista.some((h) => h.id === hojaParam)) {
        setActivoId(hojaParam);
      } else if (lista.length > 0 && !lista.some((h) => h.id === activoId)) {
        setActivoId(lista[0].id);
      }

    });

    const qOrdenes = query(collection(db, "ordenes"), orderBy("creado_en", "desc"));
    const unsubOrdenes = onSnapshot(qOrdenes, (snap) => {
      setOrdenes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubHojas();
      unsubOrdenes();
    };
  }, [user, activoId]);

  const hojaActual = hojas.find((h) => h.id === activoId);

  const crearMatrizVacia = (numFilas = 15, numCols = 7) =>
    Array.from({ length: numFilas }, () => ({
      celdas: Array.from({ length: numCols }, () => ""),
    }));

  const handleCrearHoja = async () => {
    const nombre = prompt("Nombre de la Planilla / Proyecto:", "Despiece Planchas");
    if (!nombre || !nombre.trim()) return;
    const params = new URLSearchParams(window.location.search);
    const ordenPreId = params.get("ordenId") || "";
    const ordenElegida = ordenes.find((o) => o.id === ordenPreId);
    const nombreOrdenPre = ordenElegida
      ? `#${ordenElegida.folio ? String(ordenElegida.folio).padStart(3, "0") : "---"} · ${
          ordenElegida.nombre_proyecto
        }`
      : "";

    const docRef = await addDoc(collection(db, "planillas_taller"), {
      titulo: nombre.trim(),
      orden_id: "",
      orden_nombre: "",
      filas: crearMatrizVacia(15, 7),
      creado_en: serverTimestamp(),
    });
    setActivoId(docRef.id);
  };

  const actualizarMatrizLocal = (nuevasFilas: { celdas: string[] }[]) => {
    if (!hojaActual) return;
    setHojas(
      hojas.map((h) => (h.id === hojaActual.id ? { ...h, filas: nuevasFilas } : h))
    );
  };

  const handleCambiarCelda = (r: number, c: number, valor: string) => {
    if (!hojaActual) return;
    const nuevasFilas = hojaActual.filas.map((f, idx) => {
      if (idx !== r) return f;
      const nuevasCeldas = [...f.celdas];
      nuevasCeldas[c] = valor;
      return { celdas: nuevasCeldas };
    });
    actualizarMatrizLocal(nuevasFilas);
  };

  // PEGAR BLOQUE COMPLETO DESDE NUMBERS O EXCEL (Cmd + V)
  const handlePegarDesdeNumbers = (
    e: React.ClipboardEvent<HTMLInputElement>,
    filaInicio: number,
    colInicio: number
  ) => {
    if (!hojaActual) return;
    const textoPegado = e.clipboardData.getData("text");
    if (!textoPegado.includes("\t") && !textoPegado.includes("\n")) return;

    e.preventDefault();
    const lineas = textoPegado.replace(/\r\n/g, "\n").split("\n");
    if (lineas[lineas.length - 1] === "") lineas.pop();

    const matrizPegada = lineas.map((l) => l.split("\t"));
    const totalFilasNecesarias = Math.max(
      hojaActual.filas.length,
      filaInicio + matrizPegada.length
    );
    const totalColsNecesarias = Math.max(
      hojaActual.filas[0]?.celdas.length || 7,
      colInicio + Math.max(...matrizPegada.map((r) => r.length))
    );

    const nuevaMatriz = Array.from({ length: totalFilasNecesarias }, (_, r) => {
      const filaExistente = hojaActual.filas[r]?.celdas || [];
      return {
        celdas: Array.from({ length: totalColsNecesarias }, (_, c) => filaExistente[c] || ""),
      };
    });

    matrizPegada.forEach((filaDatos, dr) => {
      filaDatos.forEach((dato, dc) => {
        nuevaMatriz[filaInicio + dr].celdas[colInicio + dc] = dato.trim();
      });
    });

    actualizarMatrizLocal(nuevaMatriz);
  };

  const handleAgregarFila = () => {
    if (!hojaActual) return;
    const cols = hojaActual.filas[0]?.celdas.length || 7;
    actualizarMatrizLocal([
      ...hojaActual.filas,
      { celdas: Array.from({ length: cols }, () => "") },
    ]);
  };

  const handleAgregarColumna = () => {
    if (!hojaActual) return;
    const colsActuales = hojaActual.filas[0]?.celdas.length || 7;
    if (colsActuales >= 20) return alert("Máximo 20 columnas.");
    actualizarMatrizLocal(
      hojaActual.filas.map((f) => ({ celdas: [...f.celdas, ""] }))
    );
  };

  const handleGuardar = async () => {
    if (!hojaActual) return;
    setGuardando(true);
    const ordenElegida = ordenes.find((o) => o.id === hojaActual.orden_id);
    const nombreOrden = ordenElegida
      ? `#${ordenElegida.folio ? String(ordenElegida.folio).padStart(3, "0") : "---"} · ${
          ordenElegida.nombre_proyecto
        }`
      : "";

    await updateDoc(doc(db, "planillas_taller", hojaActual.id), {
      titulo: hojaActual.titulo,
      orden_id: hojaActual.orden_id || "",
      orden_nombre: nombreOrden,
      filas: hojaActual.filas,
    });
    setGuardando(false);
    alert("✅ Planilla y fórmulas guardadas en la nube.");
  };

  const handleEliminarHoja = async () => {
    if (!hojaActual) return;
    if (!confirm(`¿Eliminar la planilla "${hojaActual.titulo}"?`)) return;
    await deleteDoc(doc(db, "planillas_taller", hojaActual.id));
    setActivoId("");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando planilla de cálculo...
      </div>
    );
  }
  const valorCeldaActivaCrudo =
    hojaActual?.filas[celdaActiva.fila]?.celdas[celdaActiva.col] || "";
  const refCeldaActiva = `${LETRAS_COL[celdaActiva.col] || "A"}${celdaActiva.fila + 1}`;
  const numColumnas = hojaActual?.filas[0]?.celdas.length || 7;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              📊 Planillas de Cálculo y Despiece (Con Fórmulas)
            </h1>
            <p className="text-xs text-slate-500">
              Soporta fórmulas como <b>=B2*C2</b> o <b>=SUM(D2:D10)</b>. También puedes copiar un bloque en Numbers y pegarlo (<b>Cmd + V</b>) directo en una celda.
            </p>
          </div>

          <button
            onClick={handleCrearHoja}
            className="bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs px-4 py-2.5 rounded-lg cursor-pointer shadow"
          >
            + Nueva Planilla / Hoja
          </button>
        </div>

        {/* PESTAÑAS DE HOJAS */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {hojas.map((h) => (
            <button
              key={h.id}
              onClick={() => {
                setActivoId(h.id);
                setCeldaActiva({ fila: 0, col: 0 });
              }}
              className={`px-4 py-2 rounded-t-lg text-xs font-bold border transition cursor-pointer ${
                h.id === activoId
                  ? "bg-white text-slate-900 border-slate-300 border-b-white shadow-sm"
                  : "bg-slate-200 text-slate-600 border-transparent hover:bg-slate-300"
              }`}
            >
              📄 {h.titulo}
            </button>
          ))}
        </div>

        {hojaActual ? (
          <div className="bg-white p-5 rounded-xl shadow-sm border-t-4 border-amber-400 space-y-4">
            {/* CABECERA DE LA HOJA: TÍTULO, VINCULACIÓN Y GUARDAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <input
                type="text"
                value={hojaActual.titulo}
                onChange={(e) =>
                  setHojas(
                    hojas.map((h) =>
                      h.id === hojaActual.id ? { ...h, titulo: e.target.value } : h
                    )
                  )
                }
                className="text-base font-bold text-slate-900 border-b border-slate-200 focus:border-amber-400 outline-none px-1"
              />

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={hojaActual.orden_id || ""}
                  onChange={(e) =>
                    setHojas(
                      hojas.map((h) =>
                        h.id === hojaActual.id ? { ...h, orden_id: e.target.value } : h
                      )
                    )
                  }
                  className="p-2 border border-amber-300 bg-amber-50/60 rounded-md text-xs font-medium max-w-[260px]"
                >
                  <option value="">🔗 Vincular a Obra (Opcional)...</option>
                  {ordenes.map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.folio ? String(o.folio).padStart(3, "0") : "---"} · {o.nombre_proyecto}
                    </option>
                  ))}
                </select>

                {hojaActual.orden_id && (
                  <Link
                    href={`/presupuestos/${hojaActual.orden_id}/taller`}
                    className="bg-slate-800 text-amber-400 text-xs font-bold px-3 py-2 rounded-md hover:bg-slate-700"
                  >
                    🪚 Taller
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleGuardar}
                  disabled={guardando}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-md cursor-pointer"
                >
                  {guardando ? "Guardando..." : "💾 Guardar Planilla"}
                </button>

                <button
                  type="button"
                  onClick={handleEliminarHoja}
                  className="bg-red-100 hover:bg-red-200 text-red-700 font-bold text-xs px-2.5 py-2 rounded-md cursor-pointer"
                  title="Eliminar hoja"
                >
                  🗑️
                </button>
              </div>
            </div>

            {/* BARRA DE FÓRMULAS (fx) Y BOTONES DE FILAS/COLUMNAS */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <span className="bg-slate-900 text-amber-400 font-mono font-bold text-xs px-2.5 py-1 rounded">
                  {refCeldaActiva}
                </span>
                <span className="text-slate-400 font-serif italic font-bold text-sm">fx</span>
                <input
                  type="text"
                  value={valorCeldaActivaCrudo}
                  onChange={(e) =>
                    handleCambiarCelda(celdaActiva.fila, celdaActiva.col, e.target.value)
                  }
                  placeholder="Escribe un valor o fórmula (ej: =B2*C2 o =SUM(D2:D8))..."
                  className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-mono"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAgregarFila}
                  className="bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs px-3 py-1.5 rounded cursor-pointer"
                >
                  + Fila
                </button>
                <button
                  type="button"
                  onClick={handleAgregarColumna}
                  className="bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs px-3 py-1.5 rounded cursor-pointer"
                >
                  + Columna
                </button>
              </div>
            </div>
            {/* GRILLA TIPO EXCEL / NUMBERS */}
            <div className="overflow-x-auto border border-slate-300 rounded-lg">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="w-10 p-1.5 border border-slate-600 text-center text-slate-400">
                      #
                    </th>
                    {Array.from({ length: numColumnas }, (_, cIdx) => (
                      <th
                        key={cIdx}
                        className="p-1.5 border border-slate-600 text-center font-mono min-w-[115px]"
                      >
                        {LETRAS_COL[cIdx]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hojaActual.filas.map((fila, rIdx) => (
                    <tr key={rIdx} className="hover:bg-amber-50/30">
                      <td className="bg-slate-100 border border-slate-300 text-center font-mono font-bold text-slate-500 select-none">
                        {rIdx + 1}
                      </td>
                      {fila.celdas.map((celdaCruda, cIdx) => {
                        const esActiva =
                          celdaActiva.fila === rIdx && celdaActiva.col === cIdx;
                        const valorMostrado = esActiva
                          ? celdaCruda
                          : evaluarCelda(celdaCruda, hojaActual.filas);
                        const esFormula = celdaCruda.startsWith("=");

                        return (
                          <td
                            key={cIdx}
                            className={`border border-slate-300 p-0 ${
                              esActiva ? "ring-2 ring-blue-500 z-10 relative" : ""
                            }`}
                          >
                            <input
                              type="text"
                              value={valorMostrado}
                              onFocus={() => setCeldaActiva({ fila: rIdx, col: cIdx })}
                              onChange={(e) => handleCambiarCelda(rIdx, cIdx, e.target.value)}
                              onPaste={(e) => handlePegarDesdeNumbers(e, rIdx, cIdx)}
                              className={`w-full px-2 py-1.5 outline-none bg-transparent ${
                                rIdx === 0
                                  ? "font-bold bg-slate-50 text-slate-900"
                                  : esFormula
                                  ? "font-bold text-emerald-700"
                                  : "text-slate-800"
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white p-16 rounded-xl shadow-sm text-center text-slate-400 space-y-3">
            <p className="text-sm font-bold">
              Aún no tienes planillas creadas. Haz clic en "+ Nueva Planilla / Hoja" para empezar.
            </p>
            <button
              onClick={handleCrearHoja}
              className="bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs px-4 py-2 rounded-md cursor-pointer"
            >
              + Crear primera planilla
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

