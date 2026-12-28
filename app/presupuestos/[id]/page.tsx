"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Visor3D from "../../../components/Visor3D";


export default function FichaPresupuestoPage() {
  const [user, setUser] = useState<any>(null);
  const [pedido, setPedido] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [nuevoAbono, setNuevoAbono] = useState("");
  const [id, setId] = useState<string>("");
  const router = useRouter();

  // 1. CANDADO DE SEGURIDAD Y LECTURA DE ID DESDE URL
  useEffect(() => {
    const pathId = window.location.pathname.split("/").pop() || "";
    setId(pathId);

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/");
      } else {
        setUser(currentUser);
      }
    });
    return () => unsub();
  }, [router]);

  // 2. CARGAR DATOS DEL PRESUPUESTO DESDE FIRESTORE
  useEffect(() => {
    if (!user || !id || id === "[id]") return;

    const cargarPedido = async () => {
      const snap = await getDoc(doc(db, "ordenes", id));
      if (snap.exists()) {
        const data = snap.data();
        setPedido({ id: snap.id, ...data });
        setNuevoAbono(String(data.abono || 0));
      } else {
        alert("El presupuesto no existe.");
        router.push("/dashboard");
      }
      setLoading(false);
    };

    cargarPedido();
  }, [user, id, router]);
  // 3. ACTUALIZAR ABONO EN VIVO
  const handleActualizarAbono = async () => {
    const abonoNum = Number(nuevoAbono) || 0;
    const saldo = (pedido.total_final || 0) - abonoNum;

    await updateDoc(doc(db, "ordenes", id), {
      abono: abonoNum,
      saldo_pendiente: saldo,
    });

    setPedido({ ...pedido, abono: abonoNum, saldo_pendiente: saldo });
    alert("✅ Abono actualizado correctamente.");
  };

  // 4. ELIMINAR PRESUPUESTO
  const handleEliminar = async () => {
    if (!confirm("¿Seguro que deseas eliminar esta cotización de forma permanente?")) return;
    await deleteDoc(doc(db, "ordenes", id));
    router.push("/dashboard");
  };

  if (loading || !pedido) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Generando documento formal...
      </div>
    );
  }

  const formatoCLP = (val: number) => "$" + Math.round(val).toLocaleString("es-CL");

  // ENLACE DIRECTO A WHATSAPP CON RESUMEN
  const mensajeWsp = encodeURIComponent(
    `Hola ${pedido.cliente}, te saluda Gonzalo de *elchalo muebles*. Te envío el resumen de tu presupuesto por *${pedido.nombre_proyecto}*:\n\n` +
      `💰 *Total Obra (IVA incl.):* ${formatoCLP(pedido.total_final)}\n` +
      (pedido.abono > 0 ? `✅ *Abono registrado:* ${formatoCLP(pedido.abono)}\n👉 *Saldo pendiente:* ${formatoCLP(pedido.saldo_pendiente)}\n` : "") +
      `\nQuedo atento a tus comentarios para coordinar el inicio en taller.`
  );
  const linkWhatsapp = `https://wa.me{pedido.telefono?.replace(/\D/g, "")}?text=${mensajeWsp}`;
  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12 print:bg-white print:pb-0">
      {/* BARRA DE ACCIONES (Se oculta automáticamente al imprimir o guardar PDF) */}
      <div className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-amber-400 hover:underline text-sm font-bold">
            ← Volver al Panel
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          {/* CONTROL RÁPIDO DE ABONO */}
          <div className="flex items-center bg-slate-800 rounded px-2 py-1 border border-slate-700">
            <span className="text-slate-400 mr-1.5">Abono ($):</span>
            <input
              type="number"
              value={nuevoAbono}
              onChange={(e) => setNuevoAbono(e.target.value)}
              className="w-24 bg-slate-900 text-white px-1.5 py-0.5 rounded text-xs border border-slate-600"
            />
            <button
              onClick={handleActualizarAbono}
              className="ml-1.5 bg-blue-600 hover:bg-blue-700 text-white px-2 py-0.5 rounded cursor-pointer"
            >
              Guardar
            </button>
          </div>

          <a
            href={linkWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-md"
          >
            💬 Enviar por WhatsApp
          </a>

          <button
            onClick={() => window.print()}
            className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-3 py-2 rounded-md cursor-pointer"
          >
            📄 Imprimir / Guardar PDF
          </button>
                    <Link
            href={`/presupuestos/${id}/editar`}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-md"
          >
            ✏️ Editar Obra
          </Link>
          <Link
  href={`/presupuestos/${id}/taller`}
  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-md"
>
  🪚 Hoja de Taller
</Link>

          <button
            onClick={handleEliminar}
            className="bg-red-950/60 border border-red-500/40 text-red-400 hover:bg-red-900/60 px-2.5 py-2 rounded-md cursor-pointer"
            title="Eliminar Cotización"
          >
            🗑️
          </button>
        </div>
      </div>

      {/* HOJA DOCUMENTAL FORMAL */}
      <div className="max-w-4xl mx-auto mt-6 bg-white p-10 rounded-xl shadow-md relative overflow-hidden print:shadow-none print:mt-0 print:p-4">
        {/* SELLO DE AGUA TRANSPARENTE EN EL CENTRO */}
        <img
          src="/logo.png"
          alt="Sello de Agua"
          className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] opacity-[0.04]"
        />

        {/* ENCABEZADO CORPORATIVO */}
        <div className="flex flex-wrap items-center justify-between border-b-2 border-slate-100 pb-6 mb-6 gap-4">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="Logo" className="h-20 w-auto rounded-lg object-contain" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-wide uppercase">
                ELCHALO MUEBLES
              </h1>
              <p className="text-xs font-bold text-amber-500">
                Fabricación a Medida & Diseño Industrial
              </p>
            </div>
          </div>

          <div className="text-right">
            <h2 className="text-lg font-bold text-slate-900 uppercase">PRESUPUESTO FORMAL</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Folio: #{pedido.folio ? String(pedido.folio).padStart(3, "0") : id.slice(0, 6).toUpperCase()}
              <br />
              <b>Fecha Emisión:</b> {pedido.fecha_emision}
              <br />
              <b>Validez Oferta:</b> 15 Días Correlativos
            </p>
          </div>
        </div>

        {/* BLOQUE DE DATOS DEL CLIENTE Y PROYECTO */}
        <div className="bg-slate-50 border-l-4 border-amber-400 p-4 rounded-r-lg grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8 text-xs">
          <div>
            <span className="font-bold text-slate-400 uppercase block mb-1">
              👤 Datos del Solicitante:
            </span>
            <p className="text-slate-700">
              <b>Cliente Mandante:</b> {pedido.cliente}
              <br />
              <b>Contacto Directo:</b> +{pedido.telefono}
            </p>
          </div>
          <div className="sm:border-l sm:border-dashed sm:border-slate-300 sm:pl-4">
            <span className="font-bold text-slate-400 uppercase block mb-1">
              📦 Detalle del Proyecto:
            </span>
            <p className="text-slate-700">
              <b>Obra Requerida:</b> {pedido.nombre_proyecto}
              <br />
              <b>Plazo de Entrega:</b> En base a cronograma de taller ({pedido.dias_trabajo} jornadas).
            </p>
          </div>
        </div>
{pedido.archivo_3d && (
  <Visor3D rutaArchivo={pedido.archivo_3d} titulo={pedido.nombre_proyecto} />
)}

        {/* TABLA DE INSUMOS Y MATERIALES */}
        <h3 className="text-sm font-bold text-slate-800 border-b-2 border-slate-100 pb-2 mb-3">
          📋 Desglose de Insumos, Herrajes y Cubicaciones
        </h3>
        <table className="w-full text-left border-collapse text-xs mb-8">
          <thead>
            <tr className="bg-slate-100 text-slate-600 uppercase">
              <th className="p-2.5">Descripción del Componente Técnico</th>
              <th className="p-2.5 text-center">Cantidad</th>
              <th className="p-2.5 text-right">Costo Proporcional</th>
            </tr>
          </thead>
          <tbody>
            {(pedido.materiales || []).map((m: any, idx: number) => (
              <tr key={idx} className="border-b border-slate-100">
                <td className="p-2.5">📦 {m.descripcion}</td>
                <td className="p-2.5 text-center">{m.cantidad} u.</td>
                <td className="p-2.5 text-right">{formatoCLP(m.costo)}</td>
              </tr>
            ))}
            {pedido.tiene_cajones && (
              <tr className="border-b border-slate-100">
                <td className="p-2.5">🔩 Componentes de Despiece para Sistema de Cajoneras Telescópicas</td>
                <td className="p-2.5 text-center">1 Módulo</td>
                <td className="p-2.5 text-right text-slate-500">Incluido</td>
              </tr>
            )}
            {Number(pedido.total_tapacanto_metros) > 0 && (
              <tr className="border-b border-slate-100">
                <td className="p-2.5">📏 Cubicaciones de Revestimientos y Tapacantos PVC Aplicados</td>
                <td className="p-2.5 text-center">{pedido.total_tapacanto_metros} mt</td>
                <td className="p-2.5 text-right text-slate-500">Incluido</td>
              </tr>
            )}
          </tbody>
        </table>
        {/* DESGLOSE FINANCIERO TRANSPARENTE AL ANCHO COMPLETO */}
        <div className="break-inside-avoid">
          <h3 className="text-sm font-bold text-slate-800 border-b-2 border-slate-100 pb-2 mb-3">
            💰 Resumen Económico y Desglose Técnico
          </h3>
          <table className="w-full text-left border-collapse text-xs">
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="p-2.5 w-3/4">
                  <b>📦 Costo Total de Materiales e Insumos:</b>
                  <br />
                  <span className="text-slate-500 text-[11px]">
                    Maderas, tapacantos, fijaciones y herrajes aplicados directamente a los módulos.
                  </span>
                </td>
                <td className="p-2.5 text-right font-medium">
                  {formatoCLP(pedido.costo_materiales || 0)}
                </td>
              </tr>

              <tr className="border-b border-slate-100">
                <td className="p-2.5">
                  <b>🪚 Mano de Obra & Operación de Galpón:</b>
                  <br />
                  <span className="text-slate-500 text-[11px]">
                    Carga horaria técnica asignada para dimensionado, armado y pre-ajuste ({pedido.dias_trabajo} jornadas).
                  </span>
                </td>
                <td className="p-2.5 text-right font-medium">
                  {formatoCLP(pedido.mano_obra || 0)}
                </td>
              </tr>

              <tr className="border-b border-slate-100">
                <td className="p-2.5">
                  <b>🚚 Operación Logística, Traslados y Montaje en Terreno:</b>
                  <br />
                  <span className="text-slate-500 text-[11px]">
                    Acarreo seguro de tableros desde barraca, combustible y montaje final en domicilio.
                  </span>
                </td>
                <td className="p-2.5 text-right font-medium">
                  {formatoCLP(pedido.gasto_logistico || 0)}
                </td>
              </tr>

              <tr className="border-b border-slate-100">
                <td className="p-2.5">
                  <b>✨ Margen de Utilidad, Diseño & Depreciación:</b>
                  <br />
                  <span className="text-slate-500 text-[11px]">
                    Planificación de planos, optimización técnica de cortes de la PyME y amortización de maquinaria.
                  </span>
                </td>
                <td className="p-2.5 text-right font-medium text-emerald-700">
                  {formatoCLP(pedido.utilidad_y_recargo || 0)}
                </td>
              </tr>

              <tr className="border-b border-slate-100 text-slate-500">
                <td className="p-2.5 pt-4">(+) Valor Neto General:</td>
                <td className="p-2.5 pt-4 text-right font-medium">
                  {formatoCLP(pedido.subtotal_neto || 0)}
                </td>
              </tr>

              <tr className="border-b border-slate-100 text-slate-500">
                <td className="p-2.5">(+) Impuesto IVA (19%):</td>
                <td className="p-2.5 text-right font-medium">{formatoCLP(pedido.iva || 0)}</td>
              </tr>

              <tr className="bg-slate-50 border-y-2 border-blue-900 text-blue-950 font-bold text-sm">
                <td className="p-3">VALOR TOTAL OBRA:</td>
                <td className="p-3 text-right text-base">
                  {formatoCLP(pedido.total_final || 0)}
                </td>
              </tr>

              {Number(pedido.abono) > 0 && (
                <>
                  <tr className="border-b border-slate-100 text-emerald-700 font-bold">
                    <td className="p-2.5 pt-3">(-) Abono Inicial Registrado:</td>
                    <td className="p-2.5 pt-3 text-right">{formatoCLP(pedido.abono)}</td>
                  </tr>
                  <tr className="bg-blue-50 text-blue-800 font-bold">
                    <td className="p-2.5">👉 SALDO FINAL POR COBRAR:</td>
                    <td className="p-2.5 text-right">{formatoCLP(pedido.saldo_pendiente)}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* PIE DE PÁGINA FORMAL */}
        <div className="mt-10 pt-4 border-t border-slate-200 text-center text-[11px] text-slate-400">
          💡 elchalo muebles - Soluciones en Madera. Copia digital oficial de validez comercial integrada.
          <br />
          Para formalizar este presupuesto, se requiere el abono acordado en la Ficha Técnica.
        </div>
      </div>
    </div>
  );
}
