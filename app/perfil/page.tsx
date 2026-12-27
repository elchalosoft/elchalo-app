"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, updatePassword } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";

export default function PerfilSeguridadPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [nuevaClave, setNuevaClave] = useState("");
  const [confirmarClave, setConfirmarClave] = useState("");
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

  const handleCambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nuevaClave.length < 6) {
      return alert("⚠️ La nueva contraseña debe tener al menos 6 caracteres.");
    }
    if (nuevaClave !== confirmarClave) {
      return alert("⚠️ Las contraseñas no coinciden. Revísalas nuevamente.");
    }

    setGuardando(true);
    try {
      await updatePassword(user, nuevaClave);
      alert("✅ Contraseña actualizada correctamente.");
      setNuevaClave("");
      setConfirmarClave("");
    } catch (error: any) {
      if (error.code === "auth/requires-recent-login") {
        alert(
          "🔒 Por seguridad de Firebase, debes cerrar sesión y volver a entrar antes de cambiar tu contraseña."
        );
      } else {
        alert("❌ Error al actualizar la contraseña: " + error.message);
      }
    } finally {
      setGuardando(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-bold text-slate-600">
        Cargando seguridad del taller...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <Navbar />

      <main className="max-w-xl mx-auto p-6 mt-6">
        <div className="bg-white p-8 rounded-xl shadow-sm border-t-4 border-amber-400">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
            <span className="text-2xl">🔐</span>
            <div>
              <h1 className="text-lg font-bold text-slate-800">
                Control de Seguridad y Acceso
              </h1>
              <p className="text-xs text-slate-500">
                Usuario activo: <b>{user?.email}</b>
              </p>
            </div>
          </div>

          <form onSubmit={handleCambiarPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Nueva Contraseña (Mín. 6 caracteres):
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={nuevaClave}
                onChange={(e) => setNuevaClave(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Confirmar Nueva Contraseña:
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmarClave}
                onChange={(e) => setConfirmarClave(e.target.value)}
                required
                className="w-full p-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full py-3 bg-slate-900 text-amber-400 font-bold text-sm rounded-md hover:bg-slate-800 transition cursor-pointer mt-2"
            >
              {guardando ? "Actualizando..." : "🔑 Actualizar Contraseña de Acceso"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
