"use client";

import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      // Si las credenciales son correctas, entramos directo al Dashboard
      router.push("/dashboard");
    } catch (err) {
      setError("⚠️ Correo o contraseña incorrectos. Revisa tus datos e inténtalo nuevamente.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-sm text-center border-t-4 border-amber-400">
        <img
          src="/logo.png"
          alt="Logo elchalo muebles"
          className="h-16 w-auto mx-auto mb-4 rounded-md object-contain"
        />
        <h2 className="text-xl font-bold text-slate-800">ELCHALO MUEBLES</h2>
        <p className="text-xs text-slate-500 mb-6">
          Ingresa tus credenciales de taller para acceder
        </p>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-700 p-3 rounded-md text-xs mb-4 text-left font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="text-left">
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Correo Operativo:
          </label>
          <input
            type="email"
            placeholder="chalo@elchalomuebles.cl"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full p-2.5 border border-slate-300 rounded-md text-sm text-slate-800 mb-4 focus:outline-none focus:border-blue-500"
          />

          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Contraseña de Acceso:
          </label>
          <input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full p-2.5 border border-slate-300 rounded-md text-sm text-slate-800 mb-5 focus:outline-none focus:border-blue-500"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-md font-bold text-slate-900 text-sm bg-amber-400 hover:bg-amber-500 transition cursor-pointer disabled:opacity-50"
          >
            {loading ? "Verificando..." : "🔐 Iniciar Sesión"}
          </button>
        </form>
      </div>
    </div>
  );
}
