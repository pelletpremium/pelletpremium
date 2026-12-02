// Movimiento ligado al scroll: nada se anima solo mientras la persona no baje.
// Con «reducir movimiento» la página queda completa y quieta.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const tramo = (p, a, b) => { const t = limitar((p - a) / (b - a)); return t * t * (3 - 2 * t); };
  const encabezado = $("encabezado");
  const conMovimiento = document.documentElement.classList.contains("con-movimiento");
  const pintarEncabezado = () => encabezado.classList.toggle("solido", scrollY > 30);

  if (!conMovimiento) {
    addEventListener("scroll", pintarEncabezado, { passive: true });
    pintarEncabezado();
    return;
  }

  const fondoPortada = $("fondo-portada"), brasa = $("brasa"), lienzo = $("chispas"), halo = $("brasa-halo");
  const producto = $("brasa-producto"), izq = $("brasa-izq"), der = $("brasa-der"), zonas = $("zonas"), zonasImagen = $("zonas-imagen");
  const ctx = lienzo.getContext("2d");
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const chispas = Array.from({ length: innerWidth < 700 ? 42 : 84 }, () => ({ x: azar(), y: azar(), v: 0.7 + azar() * 1.7, r: 0.8 + azar() * 2.1, f: azar() * 6.28, d: 0.012 + azar() * 0.04, c: azar() }));

  function medirLienzo() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(lienzo.clientWidth * dpr), h = Math.round(lienzo.clientHeight * dpr);
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  }

  function pintarChispas(p, fuerza) {
    medirLienzo();
    const { width: w, height: h } = lienzo;
    ctx.clearRect(0, 0, w, h);
    if (fuerza <= 0.01) return;
    ctx.globalCompositeOperation = "lighter";
    const escala = w / lienzo.clientWidth;
    for (const c of chispas) {
      const y = (((c.y - p * c.v * 1.9) % 1) + 1) % 1;
      const x = c.x + Math.sin(p * 13 * c.v + c.f) * c.d;
      const brillo = Math.sin(y * Math.PI) * (0.55 + 0.45 * Math.sin(p * 40 * c.v + c.f)) * fuerza;
      ctx.fillStyle = c.c > 0.45 ? `rgba(245,166,35,${limitar(brillo)})` : `rgba(232,72,10,${limitar(brillo)})`;
      ctx.beginPath();
      ctx.arc(x * w, y * h, c.r * escala, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function pintar() {
    pendiente = false;
    pintarEncabezado();
    const alto = innerHeight;

    const s = limitar(scrollY / alto);
    fondoPortada.style.transform = `translateY(${s * 12}%) scale(${1 + s * 0.12})`;
    fondoPortada.style.opacity = innerWidth > 1180 ? 1 - s * 0.85 : "";

    const r = brasa.getBoundingClientRect();
    if (r.bottom > 0 && r.top < alto) {
      // p recorre todo el paso de la sección; e, solo su entrada: así nunca queda una pantalla en negro.
      const p = limitar((alto - r.top) / (alto + r.height)), e = limitar(1 - r.top / alto);
      const entra = tramo(e, 0.1, 0.7);
      halo.style.opacity = entra;
      producto.style.opacity = entra;
      producto.style.transform = `translateY(${(1 - entra) * 90 - p * 24}px) scale(${0.86 + entra * 0.14})`;
      producto.style.backgroundPosition = `${35 + p * 30}% 58%`;
      // En celular el título va arriba de la palabra, así que aparece primero.
      const a = innerWidth <= 980 ? tramo(e, 0.08, 0.4) : tramo(e, 0.4, 0.8), b = tramo(e, 0.5, 0.9);
      izq.style.opacity = a;
      izq.style.transform = `translateY(${(1 - a) * 40}px)`;
      der.style.opacity = b;
      der.style.transform = `translateY(${(1 - b) * 40}px)`;
      pintarChispas(p, entra);
    }

    const z = zonas.getBoundingClientRect();
    if (z.bottom > 0 && z.top < alto) {
      const q = limitar((alto - z.top) / (alto + z.height));
      zonasImagen.style.transform = `scale(${1.04 + q * 0.3})`;
    }
  }

  let pendiente = false;
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  pintar();

  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); observador.unobserve(e.target); } });
  }, { threshold: 0.14, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".revelar").forEach((e) => observador.observe(e));
})();
