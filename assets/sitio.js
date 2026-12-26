/* Web pública: lo que se mueve en la página y la reserva (calendario con las fechas libres, precio y solicitud). */
(() => {
  const D = JSON.parse(document.getElementById("datos-sitio").textContent);
  const $ = (id) => document.getElementById(id);
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- La página ---------- */

  // Portada: las fotos van rotando
  const slides = $("slides");
  if (slides && slides.children.length > 1 && !quieto) {
    let actual = 0;
    setInterval(() => {
      const s = slides.children;
      s[actual].classList.remove("on");
      actual = (actual + 1) % s.length;
      void s[actual].offsetWidth;
      s[actual].classList.add("on");
    }, 6500);
  }

  // Barra superior sólida al bajar, y la de reservar en el celular fuera de la portada y del calendario
  const nav = $("nav");
  const mbar = $("mbar");
  const seVe = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  function alMoverse() {
    nav?.classList.toggle("solid", scrollY > 60 || !slides);
    const reservar = $("reservar");
    const mostrar = scrollY > innerHeight * 0.8 && !(reservar && seVe(reservar));
    mbar?.classList.toggle("show", mostrar);
    document.body.classList.toggle("has-bar", mostrar && innerWidth <= 760);
  }
  addEventListener("scroll", alMoverse, { passive: true });
  alMoverse();

  // Aparición suave al llegar a cada bloque
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" })
    : null;
  document.querySelectorAll("[data-reveal]").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

  // Carrusel del complejo
  const rail = $("rail");
  if (rail) {
    const paso = () => rail.firstElementChild.getBoundingClientRect().width + 18;
    $("rail-antes").addEventListener("click", () => rail.scrollBy({ left: -paso(), behavior: "smooth" }));
    $("rail-despues").addEventListener("click", () => {
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4) rail.scrollTo({ left: 0, behavior: "smooth" });
      else rail.scrollBy({ left: paso(), behavior: "smooth" });
    });
  }

  // Fotos ampliadas
  let caja = null;
  let lista = [];
  let cual = 0;
  let volverA = null;
  function mostrarFoto(i) {
    cual = (i + lista.length) % lista.length;
    const img = lista[cual].querySelector("img");
    caja.querySelector("img").src = img.currentSrc || img.src;
    caja.querySelector("img").alt = img.alt;
    caja.querySelector(".lc").textContent = `${img.alt ? `${img.alt} · ` : ""}${cual + 1} de ${lista.length}`;
  }
  function cerrarFotos() { caja.hidden = true; volverA?.focus(); }
  function abrirFotos(grupo, boton) {
    lista = [...document.querySelectorAll(`[data-lb="${grupo}"]`)].filter((b) => b.querySelector("img"));
    if (!lista.length) return;
    if (!caja) {
      caja = document.createElement("div");
      caja.className = "lb";
      caja.setAttribute("role", "dialog");
      caja.setAttribute("aria-modal", "true");
      caja.setAttribute("aria-label", "Fotos");
      caja.innerHTML = '<img alt=""><button type="button" class="x" aria-label="Cerrar">×</button><button type="button" class="pv" aria-label="Foto anterior">‹</button><button type="button" class="nx" aria-label="Foto siguiente">›</button><div class="lc"></div>';
      document.body.append(caja);
      caja.querySelector(".x").addEventListener("click", cerrarFotos);
      caja.querySelector(".pv").addEventListener("click", () => mostrarFoto(cual - 1));
      caja.querySelector(".nx").addEventListener("click", () => mostrarFoto(cual + 1));
      caja.addEventListener("click", (e) => { if (e.target === caja) cerrarFotos(); });
      addEventListener("keydown", (e) => {
        if (caja.hidden) return;
        if (e.key === "Escape") cerrarFotos();
        if (e.key === "ArrowRight") mostrarFoto(cual + 1);
        if (e.key === "ArrowLeft") mostrarFoto(cual - 1);
      });
    }
    volverA = boton;
    caja.hidden = false;
    mostrarFoto(Math.max(0, lista.indexOf(boton)));
    caja.querySelector(".x").focus();
  }
  document.querySelectorAll("[data-lb]").forEach((b) => b.addEventListener("click", () => abrirFotos(b.dataset.lb, b)));

  /* ---------- La reserva ---------- */

  const raiz = $("reserva");
  if (!raiz) return;
  raiz.hidden = false;

  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const f = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const sumar = (s, n) => { const x = f(s); x.setDate(x.getDate() + n); return iso(x); };
  const media = (s) => { const x = f(s); return `${x.getDate()} de ${MESES[x.getMonth()]}`; };
  const corta = (s) => { const x = f(s); return `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}/${x.getFullYear()}`; };
  const pesos = (n) => "$" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  const primero = sumar(D.hoy, D.reglas.anticipacion);
  const form = $("r-form");
  const estado = { unidad: D.unidades[0], desde: null, hasta: null, mes: primero.slice(0, 7), pedido: 0, cotizacion: null };

  const ocupada = (noche, u = estado.unidad) => u.ocupado.some((r) => r.desde <= noche && noche < r.hasta);
  const alta = (dia) => D.temporadas.some((t) => dia >= t.desde && dia <= t.hasta);
  const libreEntre = (u, desde, hasta) => { for (let n = desde; n < hasta; n = sumar(n, 1)) if (ocupada(n, u)) return false; return true; };

  // la primera noche ocupada después de la llegada es el último día posible de salida
  function ultimaSalida() {
    return estado.unidad.ocupado.map((r) => r.desde).filter((x) => x > estado.desde).sort()[0] || "9999-12-31";
  }

  function diaHtml(dia) {
    const eligiendoSalida = estado.desde && !estado.hasta;
    const libre = eligiendoSalida ? dia > estado.desde && dia <= ultimaSalida() : dia >= primero && !ocupada(dia);
    const clases = [
      !libre && dia >= D.hoy && ocupada(dia) ? "ocupado" : "", alta(dia) ? "alta" : "",
      dia === estado.desde ? "desde" : "", dia === estado.desde && estado.hasta ? "con-salida" : "", dia === estado.hasta ? "hasta" : "",
      estado.desde && estado.hasta && dia > estado.desde && dia < estado.hasta ? "entre" : "",
    ].filter(Boolean).join(" ");
    const elegido = dia === estado.desde || dia === estado.hasta;
    return `<button type="button" class="dia ${clases}" data-dia="${dia}" ${libre || elegido ? "" : "disabled"} aria-label="${media(dia)}${ocupada(dia) ? ", ocupado" : ""}" aria-pressed="${elegido}">${f(dia).getDate()}</button>`;
  }

  function mesHtml(mes) {
    const [y, m] = mes.split("-").map(Number);
    const dias = new Date(y, m, 0).getDate();
    const vacios = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const celdas = Array.from({ length: dias }, (_, i) => diaHtml(`${mes}-${String(i + 1).padStart(2, "0")}`)).join("");
    return `<div class="m"><h4>${MESES[m - 1]} ${y}</h4><div class="dow" aria-hidden="true">${["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="days">${"<span></span>".repeat(vacios)}${celdas}</div></div>`;
  }

  const mesMas = (mes, n) => { const [y, m] = mes.split("-").map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };

  function pintar() {
    $("r-meses").innerHTML = mesHtml(estado.mes) + mesHtml(mesMas(estado.mes, 1));
    $("r-antes").disabled = estado.mes <= primero.slice(0, 7);
    $("r-ayuda").textContent = !estado.desde ? "Elegí el día de llegada" : !estado.hasta ? `Llegada el ${media(estado.desde)}. Ahora elegí la salida` : `${plural(Math.round((f(estado.hasta) - f(estado.desde)) / 864e5), "noche", "noches")}, del ${media(estado.desde)} al ${media(estado.hasta)}`;
    $("r-llegada").textContent = estado.desde ? corta(estado.desde) : "-";
    $("r-salida").textContent = estado.hasta ? corta(estado.hasta) : "-";
  }

  // Los adicionales opcionales de la unidad, para que el huésped tilde los que quiera.
  function adicionalesUnidad() {
    const caja = $("r-adicionales");
    if (!caja) return; // la maqueta sin servidor no tiene adicionales
    const lista = estado.unidad.adicionales || [];
    caja.hidden = !lista.length;
    caja.querySelector("div").innerHTML = lista.map((x) => `<label class="extra"><input type="checkbox" data-adicional="${x.id}"><span>${esc(x.nombre)} <small>${pesos(x.monto)} ${esc(x.cobroTexto)}</small></span></label>`).join("");
  }

  function resumenUnidad() {
    const u = estado.unidad;
    $("r-titulo").textContent = u.nombre;
    const foto = $("r-foto");
    foto.hidden = !u.foto;
    if (u.foto) { foto.querySelector("img").src = u.foto; foto.querySelector("img").alt = u.nombre; }
  }

  function aviso(id, texto) {
    const e = $(id);
    e.textContent = texto || "";
    e.hidden = !texto;
  }

  async function pedir(ruta, datos) {
    const r = await fetch(`/api/publico/${D.slug}/${ruta}`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(datos) });
    const cuerpo = await r.json().catch(() => ({}));
    if (r.status === 429) throw { mensaje: "Hiciste muchos intentos. Probá de nuevo en unos minutos." };
    if (!r.ok) throw { errores: cuerpo.errors || {}, mensaje: "No pudimos mandar la solicitud. Probá de nuevo o escribinos por WhatsApp." };
    return cuerpo;
  }

  const pedido = () => {
    const d = new FormData(form);
    const adicionales = [...form.querySelectorAll("[data-adicional]:checked")].map((x) => Number(x.dataset.adicional));
    return { unidad: estado.unidad.codigo, desde: estado.desde, hasta: estado.hasta, adultos: Number(d.get("adultos")), ninos: Number(d.get("ninos")), cochera: d.get("cochera") === "1", adicionales };
  };

  function precioHtml(c) {
    const p = c.precio;
    const fila = (a, b, cls = "") => `<div class="${cls}"><span>${a}</span><span>${b}</span></div>`;
    if (!p) return "";
    // El desglose llega armado del servidor: la web no hace cuentas.
    if (p.lineas) {
      const clase = { oferta: "oferta", total: "total", sena: "hi", consultar: "hi" };
      return p.lineas.map((l) => fila(esc(l.texto), l.importe === null ? "Te pasamos la tarifa por WhatsApp" : l.importe < 0 ? `-${pesos(-l.importe)}` : pesos(l.importe), clase[l.tipo] || "")).join("");
    }
    if (p.aConsultar) return fila(plural(p.n, "noche", "noches"), "Te pasamos la tarifa por WhatsApp", "hi");
    return [
      p.normal ? fila(`${plural(p.normal, "noche", "noches")} × ${pesos(p.tarifa)}`, pesos(p.normal * p.tarifa)) : "",
      p.alta ? fila(`${plural(p.alta, "noche", "noches")} de temporada alta × ${pesos(p.tarifaAlta)}`, pesos(p.alta * p.tarifaAlta)) : "",
      p.descuento ? fila(esc(p.oferta.titulo), `-${pesos(p.descuento)}`, "oferta") : "",
      p.cochera ? fila("Cochera", pesos(p.cochera)) : "",
      p.limpieza ? fila("Limpieza", pesos(p.limpieza)) : "",
      fila("Total", pesos(p.total), "total"),
      fila(`Seña del ${p.senaPct}% para confirmar`, pesos(p.sena), "hi"),
    ].join("");
  }

  async function cotizar() {
    const seguir = $("r-seguir");
    const caja = $("r-precio");
    seguir.disabled = true;
    estado.cotizacion = null;
    aviso("r-error1");
    if (!estado.desde || !estado.hasta) { caja.innerHTML = ""; return; }
    const turno = ++estado.pedido;
    try {
      const c = await pedir("cotizar", pedido());
      if (turno !== estado.pedido) return;
      caja.innerHTML = precioHtml(c);
      if (c.disponible) { estado.cotizacion = c; seguir.disabled = false; } else aviso("r-error1", c.motivo);
    } catch (e) {
      if (turno === estado.pedido) aviso("r-error1", Object.values(e.errores || {})[0]?.[0] || e.mensaje);
    }
  }

  const minimoPersonas = (u) => Math.max(1, Number(u?.personasMinimas) || 1);

  function opcionesPersonas(adultos = null, ninos = null) {
    const max = estado.unidad.capacidad;
    const a = adultos ?? Math.max(2, minimoPersonas(estado.unidad));
    const n = ninos ?? 0;
    const armar = (nombre, desde, elegido) => {
      form.elements[nombre].innerHTML = Array.from({ length: max - desde + 1 }, (_, i) => `<option ${i + desde === elegido ? "selected" : ""}>${i + desde}</option>`).join("");
    };
    armar("adultos", 1, Math.min(Math.max(1, a), max));
    armar("ninos", 0, Math.min(Math.max(0, n), max));
  }

  function irAlPaso(n) {
    $("r-paso1").hidden = n !== 1;
    $("r-paso2").hidden = n !== 2;
    form.hidden = n === 3;
    $("r-listo").hidden = n !== 3;
    $("r-seguir").hidden = n !== 1;
    [...$("r-pasos").children].forEach((s, i) => { s.classList.toggle("on", i + 1 === n); s.classList.toggle("done", i + 1 < n); });
  }

  function elegirUnidad(codigo, { fechas = null, personas = null, adultos = null, ninos = null } = {}) {
    const adultosPrevios = adultos ?? (form.elements.adultos ? Number(form.elements.adultos.value) : null);
    const ninosPrevios = ninos ?? (form.elements.ninos ? Number(form.elements.ninos.value) : 0);
    estado.unidad = D.unidades.find((u) => u.codigo === codigo) || D.unidades[0];
    const radio = form.querySelector(`[name="unidad"][value="${estado.unidad.codigo}"]`);
    if (radio) radio.checked = true;
    if (fechas) Object.assign(estado, { desde: fechas.desde || null, hasta: fechas.hasta || null });
    let fechasOcupadas = false;
    if (estado.desde && estado.hasta && !libreEntre(estado.unidad, estado.desde, estado.hasta)) {
      Object.assign(estado, { desde: null, hasta: null });
      fechasOcupadas = true;
    }
    if (estado.desde) estado.mes = estado.desde.slice(0, 7);
    if (personas !== null) opcionesPersonas(personas, 0);
    else {
      const max = estado.unidad.capacidad;
      const a = adultosPrevios === null ? null : Math.min(adultosPrevios, max);
      const n = Math.min(Math.max(0, ninosPrevios), Math.max(0, max - (a ?? max)));
      opcionesPersonas(a, n);
    }
    adicionalesUnidad();
    resumenUnidad();
    irAlPaso(1);
    pintar();
    if (fechasOcupadas) $("r-ayuda").textContent = `Esas fechas no están libres en ${estado.unidad.nombre}. Elegí otras en el calendario`;
    cotizar();
  }

  form.querySelectorAll('[name="unidad"]').forEach((r) => r.addEventListener("change", () => elegirUnidad(Number(r.value))));
  document.querySelectorAll("[data-elegir-unidad]").forEach((a) => a.addEventListener("click", (e) => {
    const codigo = Number(a.dataset.elegirUnidad);
    if (rapida && (qDesde?.value || qHasta?.value || qPersonas?.value)) {
      e.preventDefault();
      buscar({ desde: qDesde.value, hasta: qHasta.value, personas: qPersonas.value, unidad: codigo });
    } else elegirUnidad(codigo);
  }));
  $("r-antes").addEventListener("click", () => { estado.mes = mesMas(estado.mes, -1); pintar(); });
  $("r-despues").addEventListener("click", () => { estado.mes = mesMas(estado.mes, 1); pintar(); });

  $("r-meses").addEventListener("click", (e) => {
    const dia = e.target.closest("[data-dia]")?.dataset.dia;
    if (!dia) return;
    if (!estado.desde || estado.hasta) Object.assign(estado, { desde: dia, hasta: null });
    else if (dia === estado.desde) estado.desde = null;
    else estado.hasta = dia;
    pintar();
    cotizar();
    document.querySelector(`[data-dia="${dia}"]`)?.focus();
  });

  form.addEventListener("change", (e) => { if (["adultos", "ninos", "cochera"].includes(e.target.name) || e.target.dataset.adicional) cotizar(); });

  $("r-seguir").addEventListener("click", () => {
    irAlPaso(2);
    $("reservar").scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
    $("r-nombre").focus({ preventScroll: true });
  });
  $("r-volver").addEventListener("click", () => irAlPaso(1));

  function limpiarErrores() {
    form.querySelectorAll(".con-error").forEach((c) => { c.classList.remove("con-error"); c.querySelector(".error")?.remove(); });
    aviso("r-error");
    aviso("r-error1");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("r-paso2").hidden) return;
    const boton = form.querySelector('[type="submit"]');
    const d = new FormData(form);
    limpiarErrores();
    boton.disabled = true;
    try {
      const r = await pedir("solicitudes", { ...pedido(), nombre: d.get("nombre"), tel: d.get("tel"), email: d.get("email"), mascotas: d.get("mascotas") === "1", comentarios: d.get("comentarios"), empresa: d.get("empresa") });
      const texto = `Hola! Soy ${d.get("nombre")}. Mandé la solicitud ${r.codigo} para ${estado.unidad.nombre}, del ${media(estado.desde)} al ${media(estado.hasta)}.`;
      $("r-listo").innerHTML = `<h3>Tu solicitud ya llegó</h3><p>Código <span class="code">${esc(r.codigo)}</span>. Te mandamos un correo a ${esc(d.get("email"))} con el resumen. Mandala por WhatsApp y te confirmamos la disponibilidad y los datos para la seña.</p>
        <div class="acts">${D.whatsapp ? `<a class="btn" href="https://wa.me/${D.whatsapp}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Enviar por WhatsApp</a>` : ""}</div>`;
      irAlPaso(3);
      $("r-listo").focus();
    } catch (x) {
      boton.disabled = false;
      const errores = x.errores || {};
      let sinCampo = Object.keys(errores).length ? "" : x.mensaje;
      Object.entries(errores).forEach(([k, v]) => {
        const c = form.querySelector(`[data-c="${k}"]`);
        if (!c) { sinCampo = v[0]; return; }
        c.classList.add("con-error");
        c.insertAdjacentHTML("beforeend", `<span class="error">${esc(v[0])}</span>`);
      });
      if (form.querySelector("#r-paso1 .con-error") || (sinCampo && ["unidad", "desde", "hasta"].some((k) => errores[k]))) {
        irAlPaso(1);
        aviso("r-error1", sinCampo);
      } else aviso("r-error", sinCampo);
      form.querySelector(".con-error input, .con-error select")?.focus();
    }
  });

  // Lleva al calendario con la unidad pedida o la primera donde entran todos y está libre
  function buscar({ desde = "", hasta = "", personas = null, unidad = null } = {}) {
    const minimo = Math.max(1, Math.min(...D.unidades.map(minimoPersonas)));
    const pedidas = Number(personas);
    personas = Number.isFinite(pedidas) && pedidas > 0 ? Math.max(1, Math.floor(pedidas)) : Math.max(2, minimo);
    desde = desde >= primero ? desde : "";
    hasta = desde && hasta > desde ? hasta : "";
    const acepta = (u) => u.capacidad >= personas && minimoPersonas(u) <= personas;
    const entran = D.unidades.filter(acepta).sort((a, b) => a.capacidad - b.capacidad);
    const posibles = entran.length ? entran : D.unidades.filter((u) => u.capacidad >= personas).sort((a, b) => a.capacidad - b.capacidad);
    const pedida = posibles.find((u) => u.codigo === Number(unidad));
    const libre = desde && hasta ? [pedida, ...posibles].find((u) => u && libreEntre(u, desde, hasta)) : null;
    if (libre) elegirUnidad(libre.codigo, { fechas: { desde, hasta }, personas });
    else {
      elegirUnidad((pedida || posibles[0] || D.unidades[0]).codigo, { fechas: {}, personas });
      if (desde) { estado.mes = desde.slice(0, 7); pintar(); }
      if (desde && hasta) $("r-ayuda").textContent = "Para esas fechas no queda lugar. Elegí otras en el calendario";
    }
    actualizarLinksUnidades();
    $("reservar").scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
  }

  // Buscador de la portada y links a las páginas de cada unidad con la búsqueda puesta
  const rapida = $("rapida");
  const [qDesde, qHasta] = [$("q-desde"), $("q-hasta")];
  const qPersonas = $("q-personas");
  function actualizarLinksUnidades() {
    const deUrl = new URLSearchParams(location.search);
    const valores = {
      desde: qDesde?.value || deUrl.get("desde") || "",
      hasta: qHasta?.value || deUrl.get("hasta") || "",
      personas: qPersonas?.value || deUrl.get("personas") || "",
    };
    document.querySelectorAll("a.unit-mas[data-pagina]").forEach((a) => {
      const url = new URL(a.getAttribute("href"), location.href);
      Object.entries(valores).forEach(([k, v]) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k)));
      a.href = url.toString();
    });
  }
  if (rapida) {
    qDesde.min = primero;
    qHasta.min = sumar(primero, 1);
    qDesde.addEventListener("change", () => {
      if (!qDesde.value) return;
      qHasta.min = sumar(qDesde.value, 1);
      if (!qHasta.value || qHasta.value <= qDesde.value) qHasta.value = sumar(qDesde.value, D.reglas.estadiaMinima);
      actualizarLinksUnidades();
    });
    [qHasta, qPersonas].forEach((el) => el.addEventListener("change", actualizarLinksUnidades));
    rapida.addEventListener("submit", (e) => {
      e.preventDefault();
      buscar({ desde: qDesde.value, hasta: qHasta.value, personas: qPersonas.value });
    });
  }

  opcionesPersonas();
  resumenUnidad();
  irAlPaso(1);
  pintar();
  actualizarLinksUnidades();

  // Un link con fechas (?desde=2026-12-10&hasta=2026-12-13&personas=4) llega con todo elegido
  const deLink = window.PRESELECCION || Object.fromEntries(new URLSearchParams(location.search));
  if (rapida && deLink.desde) qDesde.value = deLink.desde;
  if (rapida && deLink.hasta) qHasta.value = deLink.hasta;
  if (rapida && deLink.personas) qPersonas.value = String(deLink.personas);
  if (deLink.desde || deLink.personas) buscar(deLink);
})();

/* Videos de YouTube: el reproductor (youtube-nocookie) se carga recién cuando el visitante toca reproducir. */
(() => {
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.(".vid-play[data-video]");
    if (!b || !/^[A-Za-z0-9_-]{11}$/.test(b.dataset.video)) return;
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.video}?autoplay=1&rel=0`;
    f.title = b.dataset.titulo || "Video";
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    f.loading = "lazy";
    b.replaceWith(f);
    f.focus();
  });
})();
