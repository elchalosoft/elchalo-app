"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    if (confirm("¿Seguro que deseas cerrar tu sesión en el taller?")) {
      await signOut(auth);
      router.push("/");
    }
  };

  const linkClass = (ruta: string) =>
    pathname === ruta
      ? "text-amber-400 font-bold"
      : "text-white hover:text-amber-400";

  return (
    <nav className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between shadow-md print:hidden">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="Logo" className="h-9 w-auto rounded" />
        <span className="font-bold tracking-wide text-amber-400">ELCHALO MUEBLES</span>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm font-medium mt-2 sm:mt-0">
        <Link href="/dashboard" className={linkClass("/dashboard")}>
          📊 Panel General
        </Link>
        <Link href="/clientes" className={linkClass("/clientes")}>
          👥 Clientes
        </Link>
        <Link href="/insumos" className={linkClass("/insumos")}>
          🪵 Catálogo Precios
        </Link>
        <Link href="/gastos" className={linkClass("/gastos")}>
          💸 Libro Gastos
        </Link>
        <Link
          href="/presupuestos/nuevo"
          className="bg-amber-400 text-slate-900 px-3 py-1.5 rounded-md font-bold hover:bg-amber-500"
        >
          + Nuevo Presupuesto
        </Link>
        <Link href="/tablas" className="hover:text-amber-400 transition">
  📐 Apuntes
</Link>

                <Link href="/perfil" className={linkClass("/perfil")}>
          🔐 Seguridad
        </Link>
        <button
          onClick={handleLogout}
          className="text-red-400 border border-red-400/40 bg-red-950/40 px-3 py-1 rounded-full hover:bg-red-900/60 cursor-pointer"
        >
          🚪 Salir
        </button>
      </div>
    </nav>
  );
}
