window.PELLET_DATOS = {
  vistaDePrueba: false,
  pedidosActivos: false,
  whatsapp: "56993276429",
  whatsappVisible: "+56 9 9327 6429",
  instagram: "pelletxpress",
  pedidoMinimo: 30,
  kgPorSaco: 15,
  sacosPorPallet: 75,
  precioValidoHasta: null,
  diasMinimos: { despacho: 1, retiro: 0 },
  productos: {
    acopellet: { nombre: "AcoPellet", detalle: "Saco de 15 kg", precio: null },
    pellpac: { nombre: "Pellpac", detalle: "Pellets del Pacífico · saco de 15 kg", precio: null },
  },
  comunas: {
    "Chillán": { despacho: null },
    "Chillán Viejo": { despacho: null },
    "Bulnes": { minimo: 75, despacho: null },
    "Coihueco": { minimo: 75, despacho: null },
    "Pinto": { minimo: 75, despacho: null },
    "San Carlos": { minimo: 75, despacho: null },
  },
  retiro: {
    direccion: null,
    horario: null,
    minimo: 1,
  },
  turnos: {
    "Mañana": { horario: "10 a 12 h", termina: 12 },
    "Tarde": { horario: "14 a 20 h", termina: 20 },
  },
  pagos: ["Efectivo", "Transferencia bancaria"],
};
