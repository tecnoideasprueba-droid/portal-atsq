const DEMO = !CONFIG.url || !CONFIG.clave;
let sb = null;
const listo = DEMO ? Promise.resolve() : new Promise((ok, mal) => {
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  s.onload = () => { sb = supabase.createClient(CONFIG.url, CONFIG.clave); ok(); };
  s.onerror = () => mal(new Error("No se pudo conectar. Revise su internet."));
  document.head.appendChild(s);
});
// Almacén de demostración: solo en este navegador. No es seguro ni compartido.
let memoria = { noticias: [], documentos: [], eventos: [] };
function leerDemo() { try { const d = JSON.parse(localStorage.getItem("atsq_demo")); if (d) return { noticias: [], documentos: [], eventos: [], ...d }; } catch {} return memoria; }
function guardarDemo(d) { memoria = d; try { localStorage.setItem("atsq_demo", JSON.stringify(d)); } catch {} }
function revisar(r) { if (r.error) throw r.error; return r.data; }
async function listar(tabla, col = "creado", asc = false) {
  await listo;
  if (DEMO) { const l = [...leerDemo()[tabla]]; l.sort((a, b) => (a[col] > b[col] ? 1 : -1) * (asc ? 1 : -1)); return l; }
  return revisar(await sb.from(tabla).select("*").order(col, { ascending: asc }));
}
async function agregar(tabla, fila) {
  await listo;
  if (DEMO) { const d = leerDemo(); d[tabla].unshift({ id: Date.now(), creado: new Date().toISOString(), ...fila }); return guardarDemo(d); }
  revisar(await sb.from(tabla).insert(fila));
}
async function borrar(tabla, id) {
  await listo;
  if (DEMO) { const d = leerDemo(); d[tabla] = d[tabla].filter(x => x.id !== id); return guardarDemo(d); }
  revisar(await sb.from(tabla).delete().eq("id", id));
}
function el(tag, texto) { const e = document.createElement(tag); if (texto) e.textContent = texto; return e; }
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fechaLarga = f => new Date(f + "T12:00:00").toLocaleDateString("es-GT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function tarjeta(n) {
  const a = el("article"); a.append(el("h3", n.titulo), el("p", n.texto));
  a.lastChild.style.whiteSpace = "pre-line";
  return a;
}
function tarjetaEvento(e) {
  const a = el("article"); a.append(el("h3", e.titulo));
  a.append(el("p", "📅 " + fechaLarga(e.fecha) + (e.hora ? " · " + e.hora : "") + (e.lugar ? " · 📍 " + e.lugar : "")));
  if (e.descripcion) { const p = el("p", e.descripcion); p.style.whiteSpace = "pre-line"; a.append(p); }
  return a;
}
async function descargarDoc(d) {
  await listo;
  if (DEMO) throw new Error("En la demostración los archivos no se guardan.");
  const r = revisar(await sb.storage.from("documentos").createSignedUrl(d.ruta, 60, { download: true }));
  location.href = r.signedUrl;
}
function botonDescarga(d) {
  const b = el("button", "Descargar"); b.type = "button";
  b.onclick = async () => { try { await descargarDoc(d); } catch (e) { alert(e.message); } };
  return b;
}
async function pintarNoticias() {
  const caja = document.getElementById("lista-noticias");
  try { const l = (await listar("noticias")).filter(n => n.publica); if (l.length) caja.replaceChildren(...l.map(tarjeta)); }
  catch { caja.textContent = "No se pudieron cargar las noticias."; }
}
async function pintarEventos() {
  const caja = document.getElementById("lista-eventos");
  try {
    const todos = await listar("eventos", "fecha", true), h = hoy();
    const prox = todos.filter(e => e.fecha >= h), pas = todos.filter(e => e.fecha < h).reverse();
    const partes = prox.length ? prox.map(tarjetaEvento) : [el("p", "No hay eventos próximos por el momento.")];
    if (pas.length) { const d = el("details"); d.append(el("summary", "Eventos anteriores"), ...pas.map(tarjetaEvento)); partes.push(d); }
    caja.replaceChildren(...partes);
  } catch { caja.textContent = "No se pudieron cargar los eventos."; }
}
async function pintarDocsPublicos() {
  const caja = document.getElementById("lista-documentos");
  try {
    const l = (await listar("documentos")).filter(d => d.publico);
    const items = l.map(d => { const a = el("article"); a.append(el("strong", d.nombre), el("br"), botonDescarga(d)); return a; });
    caja.replaceChildren(...(items.length ? items : [el("p", "Aún no hay documentos disponibles.")]));
  } catch { caja.textContent = "No se pudieron cargar los documentos."; }
}
function pintarContacto() {
  const c = document.getElementById("datos-contacto"); if (!c) return;
  const linea = (t, ...n) => { const p = el("p"); p.append(el("strong", t + " "), ...n); return p; };
  const tels = [];
  CONTACTO.telefonos.forEach((t, i) => { if (i) tels.push(" · "); const a = el("a", t); a.href = "tel:+502" + t.replace(/\D/g, ""); tels.push(a); });
  const mail = el("a", CONTACTO.correo); mail.href = "mailto:" + CONTACTO.correo;
  const wa = el("a", "Escribir por WhatsApp"); wa.className = "btn"; wa.href = "https://wa.me/" + CONTACTO.whatsapp.replace(/\D/g, "");
  const partes = [linea("Teléfonos:", ...tels), linea("Correo:", mail), linea("Dirección:", CONTACTO.direccion)];
  if (CONTACTO.whatsapp) partes.push(wa);
  c.replaceChildren(...partes);
}
function pintarPortal() { pintarNoticias(); pintarEventos(); pintarDocsPublicos(); pintarContacto(); }
