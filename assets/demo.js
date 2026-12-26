/* Solo hace algo si la web se abrió desde el link de una demo de Caserito (?d=...). Cuenta el tiempo que está a la
   vista, hasta dónde bajó y qué secciones vio. No guarda cookies ni datos de quien mira. */
(function () {
  var token = new URLSearchParams(location.search).get("d");
  try {
    if (token) sessionStorage.setItem("demo", token);
    else token = sessionStorage.getItem("demo");
  } catch (e) { /* sin almacenamiento: se mide solo esta página */ }
  if (!token || !/^[A-Za-z0-9]{12}$/.test(token)) return;

  var visita;
  try { visita = sessionStorage.getItem("demo-visita"); } catch (e) {}
  if (!visita) visita = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  var segundos = 0, bajo = 0, vistas = {};
  try {
    sessionStorage.setItem("demo-visita", visita);
    segundos = Number(sessionStorage.getItem("demo-segundos")) || 0;
  } catch (e) {}

  function mirar() {
    var alto = document.documentElement.scrollHeight - innerHeight;
    bajo = Math.max(bajo, alto > 0 ? Math.min(100, Math.round((scrollY / alto) * 100)) : 100);
    document.querySelectorAll("main section, main > div").forEach(function (s) {
      var r = s.getBoundingClientRect();
      var titulo = s.querySelector("h1, h2");
      if (titulo && r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4) vistas[titulo.textContent.trim().slice(0, 40)] = true;
    });
  }

  function avisar() {
    fetch("/api/demo/" + token, {
      method: "POST", keepalive: true, credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ visita: visita, segundos: segundos, bajo: bajo, secciones: Object.keys(vistas).slice(0, 30), celular: innerWidth < 720 }),
    }).catch(function () {});
  }

  var enEstaPagina = 0;
  setInterval(function () {
    if (document.visibilityState !== "visible") return;
    segundos = Math.min(7200, segundos + 1);
    enEstaPagina += 1;
    try { sessionStorage.setItem("demo-segundos", segundos); } catch (e) {}
    mirar();
    if (enEstaPagina === 3 || enEstaPagina % 10 === 0) avisar();
  }, 1000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && segundos >= 3) avisar(); });
})();
