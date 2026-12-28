import fs from "fs";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, updateDoc, doc } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

// 1. TUS CREDENCIALES DE lib/firebase.ts
const firebaseConfig = {
  apiKey: "AIzaSyALAc7pEt5kqw1aA3eDw2Ai9CYzguZ7AcU",
  authDomain: "elchalo-muebles.firebaseapp.com",
  projectId: "elchalo-muebles",
  storageBucket: "elchalo-muebles.firebasestorage.app",
  messagingSenderId: "982414650724",
  appId: "1:982414650724:web:ac7030cbd6c8e63f4b9e71"
};

// 2. TU CORREO Y CONTRASEÑA DE ACCESO
const EMAIL_TALLER = "elchalomuebles@gmail.com";
const PASSWORD_TALLER = "elChalo1";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

async function actualizarFoliosY3D() {
  console.log("🔐 Iniciando sesión en Firebase...");
  await signInWithEmailAndPassword(auth, EMAIL_TALLER, PASSWORD_TALLER);

  // Leer respaldo SQL
  const contenido = JSON.parse(fs.readFileSync("./respaldo.json", "utf8"));
  const tablaOrdenes = contenido.find(
    (t) =>
      t.type === "table" &&
      (t.name.toLowerCase().includes("orden") || t.name.toLowerCase().includes("presupuesto"))
  );
  const filasSql = tablaOrdenes?.data || [];

  // Leer órdenes actuales en Firebase
  const snapFirebase = await getDocs(collection(db, "ordenes"));
  let maxFolioSql = filasSql.reduce((max, f) => Math.max(max, Number(f.id) || 0), 0);
  let contadorNuevos = maxFolioSql + 1;
  let actualizados = 0;

  for (const docSnap of snapFirebase.docs) {
    const data = docSnap.data();

    // Buscar coincidencia exacta por nombre de proyecto en el respaldo SQL
    const matchSql = filasSql.find(
      (f) =>
        (f.nombre_proyecto || "").trim().toLowerCase() ===
        (data.nombre_proyecto || "").trim().toLowerCase()
    );

    const folioAsignado = matchSql ? Number(matchSql.id) : contadorNuevos++;
    const ruta3d = matchSql?.archivo_3d ? matchSql.archivo_3d : data.archivo_3d || "";

    await updateDoc(doc(db, "ordenes", docSnap.id), {
      folio: folioAsignado,
      ...(ruta3d ? { archivo_3d: ruta3d } : {}),
    });

    console.log(
      `✅ Folio #${String(folioAsignado).padStart(3, "0")} -> "${data.nombre_proyecto}" ${
        ruta3d ? "(🧊 con 3D)" : ""
      }`
    );
    actualizados++;
  }

  console.log(`\n🎉 ¡Listo! Se actualizaron ${actualizados} presupuestos con Folio correlativo y modelos 3D.`);
  process.exit(0);
}

actualizarFoliosY3D().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
