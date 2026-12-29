"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Visor3D from "../../../components/Visor3D";

export default function VerPresupuestoPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [id, setId] = useState("");
  const [pedido, setPedido] = useState<any>(null);

  const [montoNuevoAbono, setMontoNuevoAbono] = useState("");
  const [metodoAbono, setMetodoAbono] = useState("Transferencia");
  const router = useRouter();

  useEffect(() => {
    const segmentos = window.location.pathname.split("/");
    const pedidoId = segmentos[segmentos.length - 1] || "";
    setId(pedidoId);

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
      }
    });
    return () => unsub();
  }, [router]);

  useEffect(() => {
    if (!user || !id || id === "[id]") return;

    const cargarPedido = async () => {
      const snap = await getDoc(doc(db, "ordenes", id));
      if (snap.exists()) {
        setPedido({ id: snap.id, ...snap.data() });
      } else {
        alert("⚠️ No se encontró el presupuesto.");
        router.push("/dashboard");
      }
      setLoading(false);
    };

    cargarPedido();
  }, [user, id, router]);

  // Registrar un nuevo abono parcial en el historial
  const handleRegistrarAbono = async () => {
    const montoNum = Math.round(Number(montoNuevoAbono) || 0);
    if (montoNum <= 0) return alert("⚠️ Ingresa un monto válido mayor a $0.");

    const historialActual: any[] = Array.isArray(pedido.historial_abonos)
      ? pedido.historial_abonos
      : Number(pedido.abono) > 0
      ? [
          {
            fecha: pedido.fecha_emision || new Date().toLocaleDateString("es-CL"),
            monto: Number(pedido.abono),
            metodo: "Abono Inicial",
          },
        ]
      : [];

    const nuevoRegistro = {
      fecha: new Date().toLocaleDateString("es-CL"),
      monto: montoNum,
      metodo: metodoAbono,
    };

    const nuevoHistorial = [...historialActual, nuevoRegistro];
    const totalAbonado = nuevoHistorial.reduce((acc, item) => acc + (Number(item.monto) || 0), 0);
    const nuevoSaldo = Math.max(0, (Number(pedido.total_final) || 0) - totalAbonado);

    await updateDoc(doc(db, "ordenes", id), {
      historial_abonos: nuevoHistorial,
      abono: totalAbonado,
      saldo_pendiente: nuevoSaldo,
    });

    setPedido({
      ...pedido,
      historial_abonos: nuevoHistorial,
      abono: totalAbonado,
      saldo_pendiente: nuevoSaldo,
    });
    setMontoNuevoAbono("");
  };

  // Eliminar un abono mal ingresado
  const handleEliminarAbono = async (indice: number) => {
    if (!confirm("¿Eliminar este registro de pago?")) return;
    const historialActual: any[] = Array.isArray(pedido.historial_abonos)
      ? pedido.historial_abonos
      : [];

    const nuevoHistorial = historialActual.filter((_, idx) => idx !== indice);
    const totalAbonado = nuevoHistorial.reduce((acc, item) => acc + (Number(item.monto) || 0), 0);
    const nuevoSaldo = Math.max(0, (Number(pedido.total_final) || 0) - totalAbonado);

    await updateDoc(doc(db, "ordenes", id), {
      historial_abonos: nuevoHistorial,
      abono: totalAbonado,
      saldo_pendiente: nuevoSaldo,
    });

    setPedido({
      ...pedido,
      historial_abonos: nuevoHistorial,
      abono: totalAbonado,
      saldo_pendiente: nuevoSaldo,
    });
  };

  const handleEliminarObra = async () => {
    if (!confirm(`¿Seguro que deseas eliminar "${pedido.nombre_proyecto}"?`)) return;
    await deleteDoc(doc(db, "ordenes", id));
    router.push("/dashboard");
  };

  if (loading || !pedido) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando ficha del presupuesto...
      </div>
    );
  }

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");
  const folioTexto = pedido.folio
    ? `#${String(pedido.folio).padStart(3, "0")}`
    : `#${id.slice(0, 6).toUpperCase()}`;

  const mensajeWhatsapp = encodeURIComponent(
    `Hola ${pedido.cliente}, te comparto el resumen de tu presupuesto (${folioTexto}) por "${
      pedido.nombre_proyecto
    }" en *elchalo muebles*:\n\n` +
      `• Total Obra (IVA incl.): *${formatoCLP(pedido.total_final || 0)}*\n` +
      `• Total Abonado: *${formatoCLP(pedido.abono || 0)}*\n` +
      `• Saldo Pendiente: *${formatoCLP(pedido.saldo_pendiente || 0)}*\n\n` +
      `Quedo atento a tus comentarios. ¡Saludos desde Chonchi!`
  );
    const handleImprimirPDF = () => {
    const tituloOriginal = document.title;
    const numeroFolio = pedido.folio
      ? String(pedido.folio).padStart(3, "0")
      : id.slice(0, 6).toUpperCase();

    document.title = `Cotización ${numeroFolio}`;
    window.print();
    setTimeout(() => {
      document.title = tituloOriginal;
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12 print:bg-white print:pb-0">
      {/* BARRA SUPERIOR DE ACCIONES */}
      <div className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard" className="text-sm text-amber-400 hover:underline font-bold">
          ← Volver al Panel
        </Link>

        {/* FORMULARIO RÁPIDO PARA REGISTRAR ABONO PARCIAL */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
          <span className="text-xs text-slate-300 font-bold">+ Abono:</span>
          <input
            type="number"
            placeholder="$ Monto"
            value={montoNuevoAbono}
            onChange={(e) => setMontoNuevoAbono(e.target.value)}
            className="w-28 px-2 py-1 rounded text-slate-900 bg-white text-xs font-bold"
          />
          <select
            value={metodoAbono}
            onChange={(e) => setMetodoAbono(e.target.value)}
            className="px-2 py-1 rounded text-slate-900 bg-white text-xs font-bold"
          >
            <option value="Transferencia">Transferencia</option>
            <option value="Efectivo">Efectivo</option>
            <option value="Tarjeta / Débito">Tarjeta / Débito</option>
          </select>
          <button
            type="button"
            onClick={handleRegistrarAbono}
            className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 px-2.5 py-1 rounded text-xs font-bold cursor-pointer"
          >
            Registrar
          </button>
        </div>

        {/* BOTONES DE ACCIÓN */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <a
            href={`https://wa.me/{pedido.telefono || "569"}?text=${mensajeWhatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-md"
          >
            💬 WhatsApp
          </a>

          <button
            onClick={handleImprimirPDF}
            className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-3 py-2 rounded-md cursor-pointer"
          >
            📄 Imprimir / PDF
          </button>


          <Link
            href={`/presupuestos/${id}/taller`}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-md"
          >
            🪚 Taller
          </Link>

          <Link
            href={`/presupuestos/${id}/editar`}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-md"
          >
            ✏️ Editar
          </Link>

          <button
            onClick={handleEliminarObra}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-md cursor-pointer"
            title="Eliminar presupuesto"
          >
            🗑️
          </button>
        </div>
      </div>

        {/* MARCA DE AGUA CENTRAL CON TU LOGO */}
<div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-10 print:opacity-15 z-0">
  <img
    src="/logo.png"
    alt="Marca de agua elchalo muebles"
    className="w-[420px] max-w-[80%] object-contain"
  />
</div>


        {/* MEMBRETE SUPERIOR CON TU LOGO A LA IZQUIERDA */}
        <div className="flex flex-wrap justify-between items-center border-b-2 border-slate-200 pb-6 mb-6 relative z-10 gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/logo.png"
              alt="Logo elchalo muebles"
              className="h-20 w-auto object-contain rounded"
            />
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900">
                elchalo <span className="text-amber-500">muebles</span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Diseño y Fabricación de Muebles a Medida · Chonchi, Chiloé
              </p>
              <p className="text-xs text-slate-500">WhatsApp: +56 9 5005 9470</p>
            </div>
          </div>

          <div className="text-right">
            <span className="inline-block bg-slate-900 text-amber-400 text-xs font-bold px-3 py-1 rounded uppercase tracking-wider">
              Presupuesto Formal
            </span>
            <div className="text-xl font-black text-slate-800 mt-2">Folio: {folioTexto}</div>
            <div className="text-xs text-slate-500">Fecha emisión: {pedido.fecha_emision}</div>
            <div className="text-xs font-bold text-blue-700 mt-0.5">
              Estado: {pedido.estado_obra || "Cotizado"}
            </div>
          </div>
        </div>


        {/* DATOS DEL CLIENTE Y PROYECTO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6 relative z-10 text-sm">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase block">Cliente</span>
            <span className="font-bold text-slate-900 text-base">{pedido.cliente}</span>
            {pedido.telefono && (
              <span className="block text-xs text-slate-500 mt-0.5">Tel: +{pedido.telefono}</span>
            )}
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase block">
              Proyecto / Mueble Cotizado
            </span>
            <span className="font-bold text-slate-900 text-base">{pedido.nombre_proyecto}</span>
            <span className="block text-xs text-slate-500 mt-0.5">
              Plazo estimado fabricación: {pedido.dias_trabajo || 1} jornada(s)
            </span>
          </div>
        </div>

        {/* VISOR 3D INTERACTIVO */}
        {pedido.archivo_3d && (
          <Visor3D rutaArchivo={pedido.archivo_3d} titulo={pedido.nombre_proyecto} />
        )}
        {/* TABLA DE INSUMOS Y MATERIALES */}
        <div className="mb-8 relative z-10">
          <h2 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-3">
            Especificación de Materiales y Componentes
          </h2>
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-900 text-white text-xs uppercase">
                <th className="p-3">Descripción del Componente / Material</th>
                <th className="p-3 text-center w-24">Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {pedido.materiales && pedido.materiales.length > 0 ? (
                pedido.materiales.map((m: any, i: number) => (
                  <tr key={i} className="border-b border-slate-200">
                    <td className="p-3 font-medium text-slate-800">{m.descripcion}</td>
                    <td className="p-3 text-center font-bold">{m.cantidad}</td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-slate-200">
                  <td className="p-3 font-medium text-slate-800">
                    Fabricación integral según diseño y medidas acordadas ({pedido.nombre_proyecto})
                  </td>
                  <td className="p-3 text-center font-bold">1</td>
                </tr>
              )}
              {Number(pedido.total_tapacanto_metros) > 0 && (
                <tr className="border-b border-slate-200 bg-slate-50/60">
                  <td className="p-3 text-slate-700">
                    Terminación cantos vistos con Tapacanto PVC ({pedido.total_tapacanto_metros} mts)
                  </td>
                  <td className="p-3 text-center font-bold">{pedido.total_tapacanto_metros} m</td>
                </tr>
              )}
              {pedido.tiene_cajones && (
                <tr className="border-b border-slate-200 bg-slate-50/60">
                  <td className="p-3 text-slate-700">
                    Sistema de cajoneras con correderas telescópicas reforzadas
                  </td>
                  <td className="p-3 text-center font-bold">Incluido</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* RESUMEN ECONÓMICO FINAL */}
        <div className="flex justify-end relative z-10">
          <div className="w-full sm:w-80 bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Valor Neto:</span>
              <span className="font-semibold">{formatoCLP(pedido.subtotal_neto || 0)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>IVA (19%):</span>
              <span className="font-semibold">{formatoCLP(pedido.iva || 0)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-slate-900 border-t border-slate-300 pt-2">
              <span>TOTAL OBRA:</span>
              <span>{formatoCLP(pedido.total_final || 0)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-bold pt-1">
              <span>Total Abonado:</span>
              <span>-{formatoCLP(pedido.abono || 0)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-red-600 border-t border-slate-300 pt-2">
              <span>SALDO PENDIENTE:</span>
              <span>{formatoCLP(pedido.saldo_pendiente ?? pedido.total_final ?? 0)}</span>
            </div>
          </div>
        </div>

        {/* HISTORIAL DE PAGOS / ABONOS RECIBIDOS */}
        {((Array.isArray(pedido.historial_abonos) && pedido.historial_abonos.length > 0) ||
          Number(pedido.abono) > 0) && (
          <div className="mt-8 pt-4 border-t border-slate-200 relative z-10">
            <h3 className="text-xs font-bold text-slate-700 uppercase mb-2">
              💳 Detalle de Pagos y Abonos Recibidos
            </h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b">
                  <th className="p-2">Fecha</th>
                  <th className="p-2">Medio de Pago</th>
                  <th className="p-2 text-right">Monto Abonado</th>
                  <th className="p-2 text-center w-12 print:hidden">Quitar</th>
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(pedido.historial_abonos) && pedido.historial_abonos.length > 0
                  ? pedido.historial_abonos
                  : [
                      {
                        fecha: pedido.fecha_emision || "Registrado",
                        metodo: "Abono Inicial",
                        monto: Number(pedido.abono),
                      },
                    ]
                ).map((ab: any, idx: number) => (
                  <tr key={idx} className="border-b border-slate-100">
                    <td className="p-2 text-slate-600">{ab.fecha}</td>
                    <td className="p-2 font-medium">{ab.metodo}</td>
                    <td className="p-2 text-right font-bold text-emerald-700">
                      {formatoCLP(ab.monto)}
                    </td>
                    <td className="p-2 text-center print:hidden">
                      {Array.isArray(pedido.historial_abonos) && (
                        <button
                          type="button"
                          onClick={() => handleEliminarAbono(idx)}
                          className="text-red-500 font-bold hover:underline cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* CONDICIONES COMERCIALES */}
        <div className="mt-8 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1 relative z-10">
          <p>
            • <b>Forma de pago:</b> 50% de abono para inicio de compra de materiales y fabricación;
            50% restante contra entrega e instalación conforme.
          </p>
          <p>• Validez de este presupuesto: 15 días corridos desde su fecha de emisión.</p>
        </div>
      </div>
  );
}

