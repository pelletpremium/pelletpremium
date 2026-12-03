(() => {
  "use strict";
  const D = window.PELLET_DATOS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pesos = (n) => "$" + Number(n).toLocaleString("es-CL");
  const monto = (v) => (v == null ? "Por confirmar" : pesos(v));
  const crear = (tag, props = {}, hijos = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
  const wa = (texto) => `https://wa.me/${D.whatsapp}?text=${encodeURIComponent(texto)}`;

  const sacos = (n) => `${n} ${n === 1 ? "saco" : "sacos"}`;
  const ENTREGAS = { despacho: "Despacho a domicilio", retiro: "Retiro en tienda" };
  const estado = {
    producto: "acopellet", cantidad: D.pedidoMinimo, otra: false, entrega: "despacho", comuna: "", fecha: "", turno: "",
    nombre: "", telefono: "", email: "", direccion: "", comentarios: "", pago: "", paso: 1,
  };
  const informativa = document.documentElement.classList.contains("modo-info");
  const dialogo = $("#dialogo-pedido");
  const esRetiro = () => estado.entrega === "retiro";

  // Fecha local (no UTC) dentro de n días, en formato AAAA-MM-DD.
  function fechaEn(dias) {
    const h = new Date();
    h.setDate(h.getDate() + dias);
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
  }
  const fechaMinima = () => fechaEn(D.diasMinimos[estado.entrega]);
  const turnoPasado = (t) => estado.fecha === fechaEn(0) && new Date().getHours() >= D.turnos[t].termina;
  const fechaLegible = (iso) => new Date(`${iso}T12:00`).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const deEjemplo = D.vistaDePrueba ? " de ejemplo" : "";

  // Guarda el pedido en esta pestaña por si el celular la recarga al volver de WhatsApp. Se borra al cerrarla.
  const CLAVE = "pellet-pedido";
  const guardar = () => { try { sessionStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* navegación privada */ } };
  function recuperar() {
    try {
      const g = JSON.parse(sessionStorage.getItem(CLAVE)) || {};
      for (const k in estado) if (typeof g[k] === typeof estado[k]) estado[k] = g[k];
    } catch { /* sin pedido guardado */ }
    if (!D.productos[estado.producto]) estado.producto = Object.keys(D.productos)[0];
    if (!D.comunas[estado.comuna]) estado.comuna = "";
    if (!ENTREGAS[estado.entrega]) estado.entrega = "despacho";
    if (!D.turnos[estado.turno]) estado.turno = "";
    if (!D.pagos.includes(estado.pago)) estado.pago = "";
    if (estado.fecha < fechaMinima()) estado.fecha = "";
    estado.telefono = digitosCelular(estado.telefono);
    estado.paso = 1;
  }
  // Admite pegar un celular chileno completo o escribir solo sus ocho dígitos.
  function digitosCelular(valor) {
    return valor.replace(/[\s()-]/g, "").replace(/^(?:\+?569|9)(?=\d{8}$)/, "");
  }
  const formatoCelular = (digitos) => "+56 9 " + digitos.slice(0, 4) + " " + digitos.slice(4);

  const minimo = () => (esRetiro() ? D.retiro.minimo ?? D.pedidoMinimo : D.comunas[estado.comuna]?.minimo ?? D.pedidoMinimo);
  const pallets = (n) => `${n / D.sacosPorPallet} ${n === D.sacosPorPallet ? "pallet" : "pallets"}`;
  const minimoComuna = (c) => { const m = D.comunas[c].minimo ?? D.pedidoMinimo; return m % D.sacosPorPallet ? sacos(m) : `${pallets(m)} (${sacos(m).replace(" ", "\u00a0")})`; };
  // Siempre 3 cantidades + «Otra»: el retiro y las comunas que parten en un pallet tienen las suyas.
  const cantidades = () => {
    const base = D.retiro.minimo ?? D.pedidoMinimo;
    if (!esRetiro() && minimo() >= D.sacosPorPallet) return [1, 2, 3].map((n) => n * D.sacosPorPallet).concat("otra");
    return esRetiro() && base < D.pedidoMinimo ? [base, 10, D.pedidoMinimo, "otra"] : [D.pedidoMinimo, 50, D.sacosPorPallet, "otra"];
  };
  // Al cambiar la entrega: sube la cantidad si no alcanza el mínimo. Devuelve true si la cambió.
  function ajustarCantidad() {
    const subio = estado.cantidad < minimo();
    if (subio) estado.cantidad = minimo();
    estado.otra = !cantidades().includes(estado.cantidad);
    return subio;
  }
  const titulo = (paso) => ["","¿Cuánto pellet necesitas?", "¿Cómo y cuándo?", esRetiro() ? "¿Quién retira?" : "¿A quién le llevamos?", "Revisa tu pedido", "Tu mensaje está listo"][paso];

  function calculo() {
    const p = D.productos[estado.producto];
    const subtotal = p.precio == null ? null : p.precio * estado.cantidad;
    // undefined = falta elegir comuna; null = despacho sin definir.
    const despacho = esRetiro() ? 0 : estado.comuna ? D.comunas[estado.comuna].despacho : undefined;
    const total = subtotal != null && despacho != null ? subtotal + despacho : null;
    return { p, subtotal, despacho, total, kg: estado.cantidad * D.kgPorSaco };
  }
  const textoDespacho = (v) => (v === undefined ? "Según comuna" : v === 0 ? "Sin costo" : monto(v));

  function filas(contenedor, datos) {
    contenedor.replaceChildren(...datos.filter(Boolean).map(([a, b, clase]) => crear("div", { className: clase || "" }, [crear("dt", { textContent: a }), crear("dd", { textContent: b })])));
  }

  function textoMensaje() {
    const { p, despacho, total, kg } = calculo(), t = digitosCelular(estado.telefono), retiro = esRetiro();
    return [
      "Hola Pellet Xpress, ¿me confirman stock y disponibilidad para esta solicitud?", "",
      `Nombre: ${estado.nombre.trim()}`,
      `Teléfono: ${formatoCelular(t)}`,
      estado.email.trim() ? `Email: ${estado.email.trim()}` : null,
      `Producto: ${p.nombre} ${D.kgPorSaco} kg`,
      `Sacos: ${estado.cantidad} x ${D.kgPorSaco} kg (${kg} kg)`,
      `Precio/saco: ${p.precio == null ? "por confirmar" : pesos(p.precio)}`,
      `Entrega: ${ENTREGAS[estado.entrega]}`,
      retiro ? null : `Despacho: ${textoDespacho(despacho).toLowerCase()}`,
      `TOTAL: ${total == null ? "por confirmar" : pesos(total)}`,
      `Pago: ${estado.pago}`,
      `Fecha preferida: ${fechaLegible(estado.fecha)} — ${estado.turno} (${D.turnos[estado.turno].horario})`,
      retiro ? null : `Dirección: ${estado.direccion.trim()}, ${estado.comuna}`,
      estado.comentarios.trim() ? `Comentarios: ${estado.comentarios.trim()}` : null,
    ].filter((x) => x !== null).join("\n");
  }

  function marcar(selector, valor) {
    $$(`${selector} button`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.valor === valor)));
  }

  function pintarCantidades() {
    $$("[data-cantidades]").forEach((c) => {
      const raiz = c.closest("form");
      const lista = cantidades();
      $$("button", c).forEach((b, n) => {
        const v = lista[n];
        b.dataset.valor = v;
        const detalle = v === "otra" ? "elige" : v % D.sacosPorPallet === 0 ? pallets(v) : `${v * D.kgPorSaco} kg`;
        b.replaceChildren(crear("span", { textContent: v === "otra" ? "Otra" : v }), crear("small", { textContent: detalle }));
        b.setAttribute("aria-label", v === "otra" ? "Otra cantidad" : `${sacos(v)}, ${detalle}`);
        b.setAttribute("aria-pressed", String(v === "otra" ? estado.otra : !estado.otra && v === estado.cantidad));
      });
      const otra = $("[data-otra]", raiz);
      otra.hidden = !estado.otra;
      const i = $("input", otra);
      i.min = minimo();
      if (document.activeElement !== i) i.value = estado.cantidad || "";
    });
  }

  function pintar() {
    guardar();
    pintarCantidades();
    $$('input[data-campo="fecha"]').forEach((i) => { i.min = fechaMinima(); });
    $$("[data-opciones-turno] button").forEach((b) => { b.disabled = turnoPasado(b.dataset.valor); });
    $$("[data-campo]").forEach((c) => { const k = c.dataset.campo; if (k in estado && document.activeElement !== c) c.value = estado[k]; });
    marcar("[data-opciones-producto]", estado.producto);
    marcar("[data-entrega]", estado.entrega);
    marcar("[data-opciones-turno]", estado.turno);
    marcar("[data-opciones-pago]", estado.pago);
    $$("[data-solo]").forEach((e) => { e.hidden = e.dataset.solo !== estado.entrega; });
    $$("[data-aviso-minimo]").forEach((e) => {
      e.hidden = esRetiro() || !estado.comuna || minimo() === D.pedidoMinimo;
      e.textContent = e.hidden ? "" : `A ${estado.comuna} despachamos desde ${minimoComuna(estado.comuna)}.`;
    });
    $("#etiqueta-fecha").textContent = esRetiro() ? "Fecha de retiro" : "Fecha de entrega";
    const lugar = D.retiro.direccion ? `Retiras en ${D.retiro.direccion}.` : "Te confirmamos la dirección de retiro por WhatsApp.";
    $("#texto-retiro").textContent = lugar + (D.retiro.horario ? ` Horario: ${D.retiro.horario}.` : "");

    const { p, subtotal, despacho, total, kg } = calculo();
    filas($("[data-cuentas]"), [
      [`${sacos(estado.cantidad)} × ${monto(p.precio)}`, monto(subtotal)],
      esRetiro() ? ["Retiro en tienda", "Sin costo"] : [estado.comuna ? `Despacho a ${estado.comuna}` : "Despacho", textoDespacho(despacho)],
      // Sin comuna todavía no hay total, pero sí se sabe cuánto cuesta el pellet.
      despacho === undefined ? ["Total sin despacho", monto(subtotal), "total"] : ["Total", monto(total), "total"],
    ]);
    filas($("[data-despacho]"), [[`Despacho${deEjemplo}`, textoDespacho(despacho)]]);
    filas($("[data-resumen]"), [
      ["Producto", `${p.nombre} ${D.kgPorSaco} kg`],
      ["Cantidad", `${sacos(estado.cantidad)} (${kg} kg)`],
      ["Entrega", esRetiro() ? ENTREGAS.retiro : `Despacho a ${estado.comuna || "—"}`],
      esRetiro() ? null : ["Dirección", estado.direccion.trim() || "—"],
      ["A nombre de", estado.nombre.trim() || "—"],
      ["Fecha", estado.fecha ? fechaLegible(estado.fecha) : "—"],
      ["Turno", estado.turno ? `${estado.turno}, ${D.turnos[estado.turno].horario}` : "—"],
      ["Pellet", monto(subtotal)],
      esRetiro() ? null : ["Despacho", textoDespacho(despacho)],
      [`Total${deEjemplo}`, monto(total), "total"],
    ]);
  }

  function error(texto, el = $("#error-asistente")) {
    el.textContent = texto || "";
    el.hidden = !texto;
    if (!texto) $$("[aria-invalid]").forEach((c) => { c.removeAttribute("aria-invalid"); c.removeAttribute("aria-describedby"); });
  }
  // Muestra el error y lleva a la persona al campo que falta. «campo» es la clave de estado.
  function mostrarFalla([texto, campo]) {
    error("");
    error(texto);
    const seccion = $(`[data-paso="${estado.paso}"]`, dialogo);
    const c = $(`[data-campo="${campo}"]`, seccion) || $(`[data-opciones-${campo}] button:not(:disabled)`, seccion);
    if (!c || c.closest("[hidden]")) return;
    if (c.matches("input, select")) { c.setAttribute("aria-invalid", "true"); c.setAttribute("aria-describedby", "error-asistente"); }
    c.focus();
  }

  function validar(paso) {
    const textoMinimo = `El pedido mínimo es de ${sacos(minimo())} (${minimo() * D.kgPorSaco} kg).`;
    if (paso === 1 && (!Number.isInteger(estado.cantidad) || estado.cantidad < minimo())) return [textoMinimo, "cantidadOtra"];
    if (paso === 2) {
      if (!esRetiro() && !estado.comuna) return ["Elige tu comuna.", "comuna"];
      if (estado.cantidad < minimo()) return [`${textoMinimo} Vuelve al paso 1 para cambiar la cantidad.`];
      if (!estado.fecha) return [esRetiro() ? "Elige la fecha de retiro." : "Elige la fecha de entrega.", "fecha"];
      if (estado.fecha < fechaMinima()) return [`Elige una fecha desde el ${fechaLegible(fechaMinima())}.`, "fecha"];
      if (!estado.turno) return ["Elige un turno.", "turno"];
      if (turnoPasado(estado.turno)) return ["Ese turno ya pasó. Elige otro turno u otra fecha.", "turno"];
    }
    if (paso === 3) {
      if (estado.nombre.trim().length < 2) return ["Escribe tu nombre.", "nombre"];
      if (!/^\d{8}$/.test(digitosCelular(estado.telefono))) return ["Escribe los 8 dígitos que siguen a +56 9.", "telefono"];
      if (estado.email.trim() && !$('#asistente [data-campo="email"]').checkValidity()) return ["Revisa tu email o déjalo en blanco.", "email"];
      if (!esRetiro() && estado.direccion.trim().length < 4) return ["Escribe tu dirección.", "direccion"];
    }
    if (paso === 4 && !estado.pago) return ["Elige cómo vas a pagar.", "pago"];
    return null;
  }

  function irA(paso) {
    estado.paso = paso;
    error("");
    $$("[data-paso]", dialogo).forEach((s) => { s.hidden = Number(s.dataset.paso) !== paso; });
    $("#titulo-paso").textContent = titulo(paso);
    $("#texto-paso").textContent = paso <= 4 ? `Paso ${paso} de 4` : "Último paso";
    $$(".progreso i").forEach((b, i) => b.classList.toggle("activo", i < paso));
    $("#volver").hidden = paso === 1;
    $("#siguiente").hidden = paso === 5;
    $("#siguiente").textContent = paso === 3 ? "Revisar pedido" : paso === 4 ? "Preparar mensaje" : "Continuar";
    const enlace = $("#abrir-whatsapp");
    enlace.hidden = paso !== 5;
    if (paso === 5) { const m = textoMensaje(); $("#mensaje-final").textContent = m; enlace.href = wa(m); }
    pintar();
    $("#titulo-paso").focus({ preventScroll: true });
    dialogo.scrollTop = 0;
  }
  async function copiarMensaje() {
    const b = $("#copiar-mensaje");
    try {
      await navigator.clipboard.writeText($("#mensaje-final").textContent);
      b.textContent = "Mensaje copiado";
    } catch {
      getSelection().selectAllChildren($("#mensaje-final"));
      b.textContent = "Texto seleccionado: cópialo";
    }
    setTimeout(() => { b.textContent = "Copiar mensaje"; }, 2500);
  }
  function abrir(paso) { if (!dialogo.open) dialogo.showModal(); irA(paso); }

  function botonOpcion(valor, titulo, detalle) {
    const b = crear("button", { type: "button", className: "opcion" }, [crear("span", { textContent: titulo }), ...(detalle ? [crear("small", { textContent: detalle })] : [])]);
    b.dataset.valor = valor;
    return b;
  }

  function iniciarConsulta() {
    const formulario = $("#consulta-stock");
    const { marca, entrega, zona, sacos, dia, turno, nombre, celular, correo, direccion, nota } = formulario.elements;
    for (const campo of [celular, $('[data-campo="telefono"]')]) {
      campo.addEventListener("input", () => {
        const digitos = digitosCelular(campo.value);
        if (digitos !== campo.value) campo.value = digitos;
      });
    }
    marca.append(...Object.values(D.productos).map((p) => new Option(p.nombre, p.nombre)));
    zona.append(...Object.keys(D.comunas).map((c) => new Option(c, c)));
    turno.append(...Object.entries(D.turnos).map(([nombre, t]) => new Option(nombre + " (" + t.horario + ")", nombre)));
    const actualizarEntrega = () => {
      const retiro = entrega.value === "retiro";
      for (const campo of [zona, direccion, nota]) {
        campo.disabled = retiro;
        campo.closest("label").hidden = retiro;
      }
      dia.min = fechaEn(D.diasMinimos[entrega.value]);
      const minimo = retiro ? 1 : (D.comunas[zona.value]?.minimo ?? D.pedidoMinimo);
      sacos.min = String(minimo);
      sacos.placeholder = minimo === 1 ? "Desde 1 saco" : "Desde " + minimo + " sacos";
    };
    entrega.addEventListener("change", actualizarEntrega);
    zona.addEventListener("change", actualizarEntrega);
    actualizarEntrega();
    const partes = Array.from(formulario.querySelectorAll("[data-parte]"));
    const titulo = $("#titulo-consulta");
    const volver = $("#consulta-volver");
    const avanzar = $("#consulta-avanzar");
    let parte = 0;

    function mostrarParte(indice) {
      parte = indice;
      partes.forEach((panel, i) => { panel.hidden = i !== indice; });
      titulo.textContent = partes[indice].dataset.parte;
      $("#consulta-progreso").textContent = `Parte ${indice + 1} de ${partes.length}`;
      volver.hidden = indice === 0;
      avanzar.textContent = indice === partes.length - 1 ? "Consultar por WhatsApp" : "Continuar";
      titulo.focus({ preventScroll: true });
      formulario.scrollIntoView({ block: "start", behavior: "instant" });
    }

    volver.addEventListener("click", () => mostrarParte(parte - 1));
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      // Revisa también las partes anteriores por si el navegador autocompletó un campo.
      for (let i = 0; i <= parte; i++) {
        const invalido = Array.from(partes[i].querySelectorAll("input, select")).find((campo) => !campo.validity.valid && !campo.disabled);
        if (invalido) {
          if (i !== parte) mostrarParte(i);
          invalido.reportValidity();
          return;
        }
      }
      if (parte < partes.length - 1) {
        mostrarParte(parte + 1);
        return;
      }
      const cuando = dia.value ? " el " + fechaLegible(dia.value) : "";
      const horario = turno.value ? " en la " + turno.value.toLowerCase() : "";
      const consulta = entrega.value === "retiro" ? "¿Puedo retirar en tienda" : "¿Hay reparto a " + zona.value;
      const unidad = sacos.valueAsNumber === 1 ? "saco" : "sacos";
      const mensaje = [
        `Hola Pellet Xpress, ¿tienen ${sacos.value} ${unidad} de ${marca.value}? ${consulta}${cuando}${horario}?`,
        `Nombre: ${nombre.value.trim()}`,
        `Celular: ${formatoCelular(celular.value)}`,
      ];
      if (entrega.value === "despacho") {
        mensaje.push(`Dirección: ${direccion.value.trim()}, ${zona.value}`);
        if (nota.value.trim()) mensaje.push(`Indicaciones: ${nota.value.trim()}`);
      }
      if (correo.value) mensaje.push(`Correo: ${correo.value.trim()}`);
      window.location.assign(wa(mensaje.join("\n")));
    });
  }

  function iniciar() {
    iniciarConsulta();
    recuperar();
    $$("[data-prueba]").forEach((e) => { e.hidden = !D.vistaDePrueba; });
    $$('select[data-campo="producto"]').forEach((s) => s.append(...Object.entries(D.productos).map(([v, p]) => new Option(`${p.nombre} · saco de ${D.kgPorSaco} kg`, v))));
    $$('select[data-campo="comuna"]').forEach((s) => s.append(new Option("Elige tu comuna", ""), ...Object.keys(D.comunas).map((c) => new Option(c, c))));
    // El texto y el valor de cada botón los pone pintarCantidades(), porque cambian con la entrega.
    $$("[data-cantidades]").forEach((c) => c.append(...cantidades().map(() => crear("button", { type: "button", className: "opcion" }))));
    $$("[data-entrega]").forEach((c) => c.append(botonOpcion("despacho", "Despacho"), botonOpcion("retiro", "Retiro en tienda")));
    $("[data-opciones-producto]").append(...Object.entries(D.productos).map(([v, p]) => botonOpcion(v, p.nombre, `${p.detalle} · ${p.precio == null ? "precio por confirmar" : pesos(p.precio)}`)));
    $("[data-opciones-turno]").append(...Object.entries(D.turnos).map(([v, t]) => botonOpcion(v, v, t.horario)));
    $("[data-opciones-pago]").append(...D.pagos.map((v) => botonOpcion(v, v)));
    $$("[data-precio]").forEach((e) => {
      const { precio } = D.productos[e.dataset.precio];
      if (precio == null) { e.textContent = "Precio por confirmar"; return; }
      const nota = D.vistaDePrueba ? "por saco, precio de ejemplo" : D.precioValidoHasta ? `por saco, hasta el ${D.precioValidoHasta}` : "por saco";
      e.append(crear("strong", { textContent: pesos(precio) }), ` ${nota}`);
    });
    $$("[data-pallet]").forEach((e) => { e.textContent = D.sacosPorPallet; });
    $$("[data-minimo]").forEach((e) => { e.textContent = D.pedidoMinimo; });
    $$("[data-minimo-kg]").forEach((e) => { e.textContent = D.pedidoMinimo * D.kgPorSaco; });
    $("[data-lista-comunas]").append(...Object.entries(D.comunas).map(([c, { despacho }]) => {
      const desde = `Desde ${minimoComuna(c)}`;
      if (informativa) return crear("li", {}, [crear("span", { textContent: c }), crear("small", { textContent: desde })]);
      const b = crear("button", { type: "button" }, [crear("span", { textContent: c }), crear("small", { textContent: `${desde} · ${despacho === 0 ? "sin costo" : despacho == null ? "costo por confirmar" : pesos(despacho)}` })]);
      b.dataset.pedirComuna = c;
      return crear("li", {}, [b]);
    }));
    $$("[data-enlace-preventa]").forEach((a) => { a.href = wa("Hola Pellet Xpress, quiero que me avisen de la preventa 2027."); });
    const pie = $("#enlace-pie");
    pie.href = `https://wa.me/${D.whatsapp}`;
    pie.textContent = `WhatsApp ${D.whatsappVisible}`;
    const ig = $("#instagram-pie");
    ig.href = `https://www.instagram.com/${D.instagram}/`;
    ig.textContent = `Instagram @${D.instagram}`;
    $$("[data-enlace-consulta]").forEach((a) => { a.href = wa("Hola Pellet Xpress, tengo una consulta."); });

    document.addEventListener("click", (e) => {
      const abrirB = e.target.closest("[data-abrir-pedido]");
      if (abrirB) return abrir(Number(abrirB.dataset.abrirPedido));
      const pedirB = e.target.closest("[data-pedir-producto]");
      if (pedirB) { estado.producto = pedirB.dataset.pedirProducto; return abrir(1); }
      const comunaB = e.target.closest("[data-pedir-comuna]");
      if (comunaB) {
        estado.comuna = comunaB.dataset.pedirComuna;
        estado.entrega = "despacho";
        ajustarCantidad();
        return abrir(1);
      }
      const c = e.target.closest("[data-cantidades] button");
      if (c) {
        if (c.dataset.valor === "otra") {
          estado.otra = true;
          pintar();
          const i = $("input", c.closest("form").querySelector("[data-otra]"));
          i.focus();
          i.select();
        } else {
          estado.otra = false;
          estado.cantidad = Number(c.dataset.valor);
          pintar();
        }
        return;
      }
      for (const [selector, clave] of [["[data-opciones-producto]", "producto"], ["[data-entrega]", "entrega"], ["[data-opciones-turno]", "turno"], ["[data-opciones-pago]", "pago"]]) {
        const b = e.target.closest(`${selector} button`);
        if (b) {
          estado[clave] = b.dataset.valor;
          error("");
          if (clave === "entrega") {
            const subio = ajustarCantidad();
            if (dialogo.open) {
              $("#titulo-paso").textContent = titulo(estado.paso);
              if (subio) error(`El despacho parte en ${sacos(minimo())}: ajustamos tu pedido a esa cantidad.`);
            }
          }
          return pintar();
        }
      }
    });
    document.addEventListener("input", (e) => {
      const k = e.target.dataset && e.target.dataset.campo;
      if (!k) return;
      if (k === "cantidadOtra") estado.cantidad = Number(e.target.value); else estado[k] = e.target.value;
      if (k === "comuna") ajustarCantidad();
      if (dialogo.open) error("");
      if (["producto", "comuna", "cantidadOtra", "fecha"].includes(k)) pintar(); else guardar();
    });
    $("#pedido-rapido").addEventListener("submit", (e) => {
      e.preventDefault();
      const m = validar(1);
      abrir(m ? 1 : 2);
      if (m) mostrarFalla(m);
    });
    $("#asistente").addEventListener("submit", (e) => {
      e.preventDefault();
      const m = validar(estado.paso);
      if (m) return mostrarFalla(m);
      irA(estado.paso + 1);
    });
    $("#volver").addEventListener("click", () => irA(estado.paso - 1));
    $("#copiar-mensaje").addEventListener("click", copiarMensaje);
    $("#cerrar-pedido").addEventListener("click", () => dialogo.close());
    dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });

    const calc = () => { const a = Number($("#sacos-semana").value), b = Number($("#semanas").value); return a > 0 && b > 0 ? Math.ceil(a * b) : 0; };
    const ver = () => { const n = calc(); $("#resultado-sacos").textContent = n ? sacos(n) : "—"; error("", $("#error-calculadora")); };
    $("#sacos-semana").addEventListener("input", ver);
    $("#semanas").addEventListener("input", ver);
    $("#calculadora").addEventListener("submit", (e) => {
      e.preventDefault();
      const n = calc();
      if (n < minimo()) return error(`${esRetiro() ? "El pedido mínimo es de" : "El despacho parte en"} ${sacos(minimo())}. Para menos, elige retiro en tienda.`, $("#error-calculadora"));
      estado.cantidad = n;
      estado.otra = !cantidades().includes(n);
      abrir(1);
    });
    pintar();
  }
  iniciar();
})();
