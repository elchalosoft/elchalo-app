"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";

export default function Navbar() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    if (confirm("¿Seguro que deseas cerrar sesión?")) {
      await signOut(auth);
      router.push("/");
    }
  };

  const enlaces = [
    { href: "/dashboard", label: "📊 Panel" },
    { href: "/clientes", label: "👥 Clientes" },
    { href: "/insumos", label: "🪵 Catálogo" },
    { href: "/gastos", label: "💸 Gastos" },
    { href: "/tablas", label: "📐 Apuntes" },
    { href: "/seguridad", label: "🔐 Seguridad" },
  ];

  return (
    <header className="bg-slate-900 text-white shadow-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
        {/* LOGO Y MARCA */}
        <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.png"
            alt="Logo elchalo muebles"
            className="h-8 w-8 object-contain rounded"
          />
          <span className="font-black tracking-wide text-amber-400 text-sm sm:text-base uppercase">
            ELCHALO MUEBLES
          </span>
        </Link>

        {/* MENÚ ESCRITORIO (PANTALLAS GRANDES) */}
        <nav className="hidden lg:flex items-center gap-4 text-xs font-bold">
          {enlaces.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-2.5 py-1.5 rounded transition ${
                pathname === item.href
                  ? "bg-slate-800 text-amber-400"
                  : "text-slate-200 hover:text-amber-400"
              }`}
            >
              {item.label}
            </Link>
          ))}

          <Link
            href="/presupuestos/nuevo"
            className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-3 py-1.5 rounded-md font-extrabold transition"
          >
            + Nuevo
          </Link>

          <button
            onClick={handleLogout}
            className="border border-red-500/50 text-red-300 hover:bg-red-950 px-2.5 py-1.5 rounded-md cursor-pointer"
          >
            🚪 Salir
          </button>
        </nav>

        {/* BOTONES RÁPIDOS EN CELULAR (1 SOLA LÍNEA) */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/presupuestos/nuevo"
            className="bg-amber-400 text-slate-900 px-2.5 py-1.5 rounded-md text-xs font-extrabold"
          >
            + Nuevo
          </Link>

          <button
            type="button"
            onClick={() => setMenuAbierto(!menuAbierto)}
            className="bg-slate-800 border border-slate-700 text-amber-400 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer"
          >
            {menuAbierto ? "✕ Cerrar" : "☰ Menú"}
          </button>
        </div>
      </div>

      {/* PANEL DESPLEGABLE EN CELULAR */}
      {menuAbierto && (
        <div className="lg:hidden bg-slate-800 border-t border-slate-700 px-4 py-3 grid grid-cols-2 gap-2 text-xs font-bold">
          {enlaces.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuAbierto(false)}
              className={`p-2.5 rounded-lg border ${
                pathname === item.href
                  ? "bg-slate-900 text-amber-400 border-amber-400/50"
                  : "bg-slate-900/50 text-slate-200 border-slate-700"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <button
            onClick={handleLogout}
            className="col-span-2 p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-red-300 text-center cursor-pointer"
          >
            🚪 Cerrar Sesión
          </button>
        </div>
      )}
    </header>
  );
}
