const $ = id => document.getElementById(id);
const USUARIOS_DEMO = [
  { correo: "admin@example.com", clave: "demo-admin", nombre: "Administradora (ejemplo)", rol: "admin" },
  { correo: "asociado@example.com", clave: "demo-socio", nombre: "Asociado (ejemplo)", rol: "asociado" }
];
let yo = null;
$("demo").hidden = !DEMO;
const decir = t => $("mensaje").textContent = t;
async function intentar(fn) { try { decir(""); await fn(); } catch (e) { decir("Error: " + e.message); } }

async function entrar(correo, clave) {
  await listo;
  if (DEMO) {
    const u = USUARIOS_DEMO.find(u => u.correo === correo && u.clave === clave);
    if (!u) throw new Error("Correo o contraseña incorrectos.");
    return u;
  }
  const { user } = revisar(await sb.auth.signInWithPassword({ email: correo, password: clave }));
  return perfilDe(user.id);
}
async function perfilDe(id) {
  const p = revisar(await sb.from("perfiles").select("*").eq("id", id).single());
  if (!p.activo) { await sb.auth.signOut(); throw new Error("Su usuario aún no está activado."); }
  return p;
}
function boton(texto, accion) { const b = el("button", texto); b.type = "button"; b.onclick = () => intentar(accion); return b; }
async function pintar() {
  const esAdmin = yo.rol === "admin";
  const noticias = (await listar("noticias")).map(n => {
    const t = tarjeta(n);
    if (esAdmin) t.append(boton("Eliminar", async () => { if (confirm("¿Eliminar esta noticia?")) { await borrar("noticias", n.id); await pintar(); } }));
    return t;
  });
  $("noticias").replaceChildren(...(noticias.length ? noticias : [el("p", "Sin noticias todavía.")]));
  const evs = (await listar("eventos", "fecha", true)).map(e => {
    const t = tarjetaEvento(e);
    if (esAdmin) t.append(boton("Eliminar", async () => { if (confirm("¿Eliminar este evento?")) { await borrar("eventos", e.id); await pintar(); } }));
    return t;
  });
  $("eventos").replaceChildren(...(evs.length ? evs : [el("p", "Sin eventos todavía.")]));
  const docs = (await listar("documentos")).map(d => {
    const t = el("article"); t.append(el("strong", d.nombre + (d.publico ? " (público)" : "")), el("br"), boton("Descargar", () => descargarDoc(d)));
    if (esAdmin) t.append(boton("Eliminar", async () => {
      if (!confirm("¿Eliminar este documento?")) return;
      if (!DEMO) revisar(await sb.storage.from("documentos").remove([d.ruta]));
      await borrar("documentos", d.id); await pintar();
    }));
    return t;
  });
  $("documentos").replaceChildren(...(docs.length ? docs : [el("p", "Sin documentos todavía.")]));
}
async function abrir(u) {
  yo = u; $("ingreso").hidden = true; $("zona").hidden = false;
  $("saludo").textContent = "Bienvenido(a), " + u.nombre;
  $("admin").hidden = u.rol !== "admin";
  await pintar();
}
$("ingreso").onsubmit = e => { e.preventDefault(); intentar(async () => abrir(await entrar($("correo").value.trim(), $("clave").value))); };
$("salir").onclick = async () => { if (!DEMO) await sb.auth.signOut(); location.reload(); };
$("fnoticia").onsubmit = e => { e.preventDefault(); intentar(async () => {
  await agregar("noticias", { titulo: $("titulo").value, texto: $("texto").value, publica: $("publica").checked });
  e.target.reset(); await pintar(); decir("Noticia publicada.");
}); };
$("fevento").onsubmit = e => { e.preventDefault(); intentar(async () => {
  await agregar("eventos", { titulo: $("etitulo").value, fecha: $("efecha").value, hora: $("ehora").value, lugar: $("elugar").value, descripcion: $("edesc").value });
  e.target.reset(); await pintar(); decir("Evento agregado.");
}); };
$("fdoc").onsubmit = e => { e.preventDefault(); intentar(async () => {
  const f = $("archivo").files[0];
  const ruta = Date.now() + "-" + f.name.normalize("NFD").replace(/[^\w.-]/g, "_");
  if (!DEMO) revisar(await sb.storage.from("documentos").upload(ruta, f));
  await agregar("documentos", { nombre: $("nombre").value, ruta, publico: $("dpublico").checked });
  e.target.reset(); await pintar(); decir("Documento registrado.");
}); };
$("copia").onclick = () => intentar(async () => {
  const datos = { fecha: new Date().toISOString(), noticias: await listar("noticias"), documentos: await listar("documentos"), eventos: await listar("eventos", "fecha", true),
    usuarios: DEMO ? USUARIOS_DEMO.map(({ clave, ...u }) => u) : revisar(await sb.from("perfiles").select("*")) };
  const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  a.download = "copia_ATSQ_" + datos.fecha.slice(0, 10) + ".json"; a.click();
});
if (!DEMO) intentar(async () => { await listo; const { data } = await sb.auth.getSession(); if (data.session) await abrir(await perfilDe(data.session.user.id)); });
