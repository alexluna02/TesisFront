import { jsPDF } from 'jspdf'
import { diseaseKey, recommendationsFor } from './diseases.js'
import { DISEASES as GUIA } from './Enfermedades.jsx'
import { SEVERITY_LIMITS } from './severity.js'
import imgCabecera from './Imagenes/informe-cabecera.webp'
import imgPie from './Imagenes/informe-pie.webp'
import imgManos from './Imagenes/informe-manos.png'
import imgMaiz from './Imagenes/informe-maiz.png'
import imgLogo from './Imagenes/logo-hojas.png'

// «Informe de Análisis» en PDF según la maqueta del usuario (images/27.png, hoja Carta).
// La página se dibuja en un canvas a 2× la maqueta (≈ 260 ppp) con la fuente de la app y se coloca
// como imagen en el PDF; encima va una capa de texto invisible para poder buscar y copiar el texto.
// Los textos salen de la propia app: síntomas de la guía de Enfermedades, recomendaciones de
// diseases.js y los límites de severidad de severity.js. El porcentaje es el área de la foto
// analizada que el modelo clasificó como la enfermedad (no el porcentaje de hojas del cultivo).

const W = 1102
const H = 1427
const K = 2                                   // resolución del canvas respecto de la maqueta
const MM = 215.9 / W                           // milímetros por píxel de la maqueta (hoja Carta)
const PT = MM / 0.3528                         // puntos tipográficos por píxel de la maqueta
const FUENTE = '"Plus Jakarta Sans", "Manrope", "Inter", sans-serif'
const C = {
  tinta: '#14213a',
  texto: '#222c3f',
  verde: '#0d6b3a',
  verdeOsc: '#0c4f2d',
  verdeVivo: '#16a05c',
  borde: '#e3ece6',
}

const NOMBRE = { roya: 'Roya', tizon: 'Tizón', mancha: 'Mancha blanca', sano: 'Cultivo sano' }
const MINUSCULA = { roya: 'roya', tizon: 'tizón', mancha: 'mancha blanca' }
const NIVEL = { Leve: 'leve', Moderada: 'moderado', Grave: 'grave' }
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

// «¿Cuándo actuar?» según la severidad (los mismos criterios de la escala de la app)
const CUANDO = {
  Grave: ['Lo ideal es tratar ahora,', 'antes de que la enfermedad se extienda más en tu cultivo.'],
  Moderada: ['Conviene iniciar el tratamiento,', 'porque la afectación está en progreso.'],
  Leve: ['Aumenta la vigilancia:', 'la afectación es inicial; revisa tu cultivo cada pocos días.'],
  Sano: ['No necesitas tratamiento,', 'sigue revisando tu cultivo cada 7 a 10 días.'],
}
const CONSEJOS = [
  'Realiza monitoreos frecuentes en tus cultivos.',
  'Usa semillas certificadas y variedades resistentes.',
  'Mantén una nutrición adecuada para tus plantas.',
]

// ── Iconos (rutas de 24×24) ───────────────────────────────────────────────────
const P = {
  check: 'M6.5 12.5l3.6 3.6L17.5 8.5',
  calendario: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-11A2.5 2.5 0 0 1 5.5 5ZM3 10h18M8 3v4M16 3v4',
  puntos: 'M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01M16.5 17h.01',
  reloj: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18ZM12 7.5V12l3.2 2',
  bombilla: 'M9.3 17.5h5.4M10 20.5h4M12 4a5.8 5.8 0 0 0-3.4 10.5c.6.5.9 1.1.9 1.9v1.1h5v-1.1c0-.8.3-1.4.9-1.9A5.8 5.8 0 0 0 12 4ZM12 0.6v1.4M3.6 4.1l1 1M20.4 4.1l-1 1M1 11.2h1.5M21.5 11.2H23',
  escudo: 'M12 2.5l7.5 3v5.6c0 4.8-3.2 8.8-7.5 10.4-4.3-1.6-7.5-5.6-7.5-10.4V5.5Z',
  hojaEscudo: 'M8.6 15.4c.4-3.8 2.8-6.3 6.8-6.9-.2 4.1-2.6 6.6-6.8 6.9ZM8.6 15.4l3.6-3.6',
  gota: 'M12 2.8s6.3 6.8 6.3 11.4a6.3 6.3 0 0 1-12.6 0C5.7 9.6 12 2.8 12 2.8Z',
  basura: 'M4 7h16M9.5 7V4.5h5V7M6.2 7l1 13.5h9.6l1-13.5M10 11v6M14 11v6',
  ciclo: 'M19.5 11A7.5 7.5 0 0 0 6.3 6.3L4.5 8.2M4.5 4v4.2h4.2M4.5 13a7.5 7.5 0 0 0 13.2 4.7l1.8-1.9M19.5 20v-4.2h-4.2',
  ojo: 'M2 12s3.6-6.8 10-6.8S22 12 22 12s-3.6 6.8-10 6.8S2 12 2 12ZM12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6Z',
  viento: 'M3 8.5h10.5a2.8 2.8 0 1 0-2.8-2.8M3 12.5h15a3 3 0 1 1-3 3M3 16.5h7',
  documento: 'M8 4h8a2 2 0 0 1 2 2v14H6V6a2 2 0 0 1 2-2ZM9 2.8h6V5.5H9ZM9 10h6M9 13.5h6M9 17h4',
  brote: 'M12 21v-8M12 13c0-4.3-2.8-7.4-8-7.4 0 5.3 3 7.4 8 7.4ZM12 15c0-4.3 2.8-7.4 8-7.4 0 5.3-3 7.4-8 7.4Z',
  hoja: 'M5 19C5 10.5 10.2 5 20 4c-.8 9.8-6.4 15-15 15ZM5 19l8.5-8.5',
}
// Ícono de cada recomendación según lo que pide
function iconoRecomendacion(texto) {
  const t = texto.toLowerCase()
  if (/fungicid/.test(t)) return 'escudo'
  if (/ventila/.test(t)) return 'viento'
  if (/dren|humedad|riego|hídric/.test(t)) return 'gota'
  if (/residuo|retirar|eliminar/.test(t)) return 'basura'
  if (/rotaci/.test(t)) return 'ciclo'
  if (/monitore|vigil|revisi|frecuencia/.test(t)) return 'ojo'
  if (/registr|document/.test(t)) return 'documento'
  if (/variedad|semilla|suelo|enmienda/.test(t)) return 'brote'
  return 'hoja'
}

// ── Utilidades de dibujo ──────────────────────────────────────────────────────
const cargar = (src) => new Promise((resolve) => {
  if (!src) { resolve(null); return }
  const img = new Image()
  if (/^https?:/i.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous'
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = src
})

// Una imagen de otro dominio sin CORS «ensucia» el canvas y no se podría exportar: se descarta
function utilizable(img) {
  if (!img) return null
  try {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    const x = c.getContext('2d')
    x.drawImage(img, 0, 0, 1, 1)
    x.getImageData(0, 0, 1, 1)
    return img
  } catch {
    return null
  }
}

function caminoRedondeado(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function tarjeta(ctx, x, y, w, h, r, { relleno = '#ffffff', borde = C.borde, sombra = true } = {}) {
  ctx.save()
  if (sombra) {
    ctx.shadowColor = 'rgba(15, 60, 40, 0.10)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 6
  }
  caminoRedondeado(ctx, x, y, w, h, r)
  ctx.fillStyle = relleno
  ctx.fill()
  ctx.restore()
  if (borde) {
    caminoRedondeado(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r)
    ctx.strokeStyle = borde
    ctx.lineWidth = 1.2
    ctx.stroke()
  }
}

const degradado = (ctx, x0, y0, x1, y1, paradas) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  paradas.forEach(([p, c]) => g.addColorStop(p, c))
  return g
}

function icono(ctx, nombre, cx, cy, tam, color, { grosor = 2, relleno = false } = {}) {
  ctx.save()
  ctx.translate(cx - tam / 2, cy - tam / 2)
  ctx.scale(tam / 24, tam / 24)
  const p = new Path2D(P[nombre])
  if (relleno) {
    ctx.fillStyle = color
    ctx.fill(p)
  } else {
    ctx.strokeStyle = color
    ctx.lineWidth = grosor
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke(p)
  }
  ctx.restore()
}

function circuloCheck(ctx, cx, cy, r, color = '#4fb548') {
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  icono(ctx, 'check', cx, cy, r * 1.55, '#ffffff', { grosor: 3.2 })
}

// Texto con varios estilos y ajuste de línea. runs: [{ t, peso, color }]. Devuelve la y de la
// siguiente línea. Cada línea se anota en `capa` para la capa de texto invisible del PDF.
function parrafo(ctx, capa, runs, x, y, anchoMax, tam, interlinea, { alinear = 'left' } = {}) {
  const fichas = []
  for (const r of runs) {
    for (const parte of String(r.t).split(/(\s+)/)) if (parte) fichas.push({ ...r, t: parte })
  }
  const medir = (f) => {
    ctx.font = `${f.peso ?? 500} ${tam}px ${FUENTE}`
    return ctx.measureText(f.t).width
  }
  const lineas = []
  let linea = []
  let ancho = 0
  for (const f of fichas) {
    const esEspacio = /^\s+$/.test(f.t)
    const w = medir(f)
    if (esEspacio) {
      if (linea.length) { linea.push({ ...f, w }); ancho += w }
      continue
    }
    if (linea.length && ancho + w > anchoMax) {
      while (linea.length && /^\s+$/.test(linea[linea.length - 1].t)) ancho -= linea.pop().w
      lineas.push({ fichas: linea, ancho })
      linea = []
      ancho = 0
    }
    linea.push({ ...f, w })
    ancho += w
  }
  while (linea.length && /^\s+$/.test(linea[linea.length - 1].t)) ancho -= linea.pop().w
  if (linea.length) lineas.push({ fichas: linea, ancho })

  lineas.forEach((l, i) => {
    const base = y + i * interlinea
    let cx = alinear === 'center' ? x - l.ancho / 2 : x
    for (const f of l.fichas) {
      ctx.font = `${f.peso ?? 500} ${tam}px ${FUENTE}`
      ctx.fillStyle = f.color ?? C.texto
      ctx.fillText(f.t, cx, base)
      cx += f.w
    }
    capa.push({
      t: l.fichas.map((f) => f.t).join(''),
      x: alinear === 'center' ? x - l.ancho / 2 : x,
      y: base,
      tam,
      negrita: l.fichas.some((f) => (f.peso ?? 500) >= 700),
    })
  })
  return y + lineas.length * interlinea
}

const lineasDe = (ctx, texto, anchoMax, tam, peso = 500) => {
  ctx.font = `${peso} ${tam}px ${FUENTE}`
  const palabras = texto.split(/\s+/)
  let n = 1
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (ctx.measureText(prueba).width > anchoMax && actual) { n += 1; actual = p } else actual = prueba
  }
  return n
}

// Imagen completa dentro de la caja (sin recortes), sobre un fondo desenfocado de la misma foto
function fotoCompleta(ctx, img, x, y, w, h, r) {
  ctx.save()
  caminoRedondeado(ctx, x, y, w, h, r)
  ctx.clip()
  ctx.fillStyle = '#16301f'
  ctx.fillRect(x, y, w, h)
  if (img) {
    const cubre = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    ctx.filter = 'blur(14px) brightness(0.75)'
    ctx.drawImage(img, x + (w - img.naturalWidth * cubre) / 2, y + (h - img.naturalHeight * cubre) / 2, img.naturalWidth * cubre, img.naturalHeight * cubre)
    ctx.filter = 'none'
    ctx.fillStyle = 'rgba(10, 30, 18, 0.25)'
    ctx.fillRect(x, y, w, h)
    const cabe = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const dw = img.naturalWidth * cabe
    const dh = img.naturalHeight * cabe
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
  }
  ctx.restore()
}

// ── Página ────────────────────────────────────────────────────────────────────
function dibujar(ctx, capa, d, imgs) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'

  // Cabecera: campo con dron (de la maqueta) y textos encima
  if (imgs.cabecera) ctx.drawImage(imgs.cabecera, 0, 0, W, 252)
  if (imgs.logo) ctx.drawImage(imgs.logo, 92, 30, 92, 68)
  parrafo(ctx, capa, [{ t: 'AgroScan', peso: 800, color: '#0e6b3a' }], 137, 132, 400, 36, 40, { alinear: 'center' })
  parrafo(ctx, capa, [{ t: 'Cultivos más saludables', peso: 600, color: '#0d5a32' }], 137, 153, 400, 13.5, 16, { alinear: 'center' })
  ctx.fillStyle = 'rgba(13, 90, 50, 0.35)'
  ctx.fillRect(251, 38, 1.6, 112)
  parrafo(ctx, capa, [{ t: 'Informe de Análisis', peso: 800, color: C.verdeOsc }], 282, 92, 560, 42, 48)
  parrafo(ctx, capa, [{ t: 'Diagnóstico inteligente para el campo', peso: 500, color: '#1c2740' }], 284, 125, 560, 18.5, 22)

  tarjeta(ctx, 842, 34, 228, 116, 18, { relleno: 'rgba(255, 255, 255, 0.80)', borde: 'rgba(255, 255, 255, 0.95)', sombra: false })
  icono(ctx, 'calendario', 873, 69, 27, '#138a4c', { grosor: 2 })
  icono(ctx, 'puntos', 873, 69, 27, '#138a4c', { grosor: 2.6 })
  icono(ctx, 'reloj', 873, 118, 27, '#138a4c', { grosor: 2.1 })
  parrafo(ctx, capa, [{ t: 'Fecha del análisis:', peso: 500, color: '#1c2740' }], 902, 66, 160, 12.5, 16)
  // La fecha va en una sola línea (los meses largos reducen un poco la letra)
  let tamFecha = 13
  ctx.font = `600 ${tamFecha}px ${FUENTE}`
  while (tamFecha > 10.5 && ctx.measureText(d.fecha).width > 162) {
    tamFecha -= 0.5
    ctx.font = `600 ${tamFecha}px ${FUENTE}`
  }
  parrafo(ctx, capa, [{ t: d.fecha, peso: 600, color: C.tinta }], 902, 86, 400, tamFecha, 16)
  parrafo(ctx, capa, [{ t: 'Hora:', peso: 500, color: '#1c2740' }], 902, 113, 160, 12.5, 16)
  parrafo(ctx, capa, [{ t: d.hora, peso: 600, color: C.tinta }], 902, 133, 160, 13, 16)

  // ── Resultado ────────────────────────────────────────────────────────────────
  tarjeta(ctx, 38, 242, 1030, 226, 26)
  tarjeta(ctx, 48, 256, 442, 200, 22, { relleno: degradado(ctx, 48, 0, 490, 0, [[0, '#f3fbf2'], [1, '#e6f4e8']]), borde: '#dcefe0', sombra: false })
  ctx.beginPath()
  ctx.arc(113, 322, 46, 0, Math.PI * 2)
  ctx.fillStyle = degradado(ctx, 80, 280, 150, 365, [[0, '#19a85a'], [1, '#04773f']])
  ctx.fill()
  icono(ctx, 'check', 113, 322, 74, '#ffffff', { grosor: 3 })
  parrafo(ctx, capa, [{ t: 'Resultado del análisis', peso: 700, color: C.tinta }], 178, 300, 300, 23, 26)
  let tamNombre = 62
  ctx.font = `800 ${tamNombre}px ${FUENTE}`
  while (tamNombre > 34 && ctx.measureText(d.nombre).width > 300) {
    tamNombre -= 2
    ctx.font = `800 ${tamNombre}px ${FUENTE}`
  }
  parrafo(ctx, capa, [{ t: d.nombre, peso: 800, color: '#0f1d33' }], 182, 364, 320, tamNombre, tamNombre)
  parrafo(ctx, capa, d.descripcion, 70, 416, 412, 18.5, 27)

  // Indicador del área afectada
  const gx = 622
  const gy = 350
  const radio = 82
  const ini = (135 * Math.PI) / 180
  const barrido = (270 * Math.PI) / 180
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 17
  ctx.strokeStyle = '#dfe2e8'
  ctx.beginPath()
  ctx.arc(gx, gy, radio, ini, ini + barrido)
  ctx.stroke()
  const fraccion = Math.min(1, Math.max(0, d.porcentaje / 100))
  if (fraccion > 0) {
    ctx.strokeStyle = degradado(ctx, gx - radio, gy + radio, gx + radio, gy - radio, d.colores)
    ctx.beginPath()
    ctx.arc(gx, gy, radio, ini, ini + barrido * Math.max(fraccion, 0.012))
    ctx.stroke()
  }
  ctx.restore()
  parrafo(ctx, capa, [{ t: d.porcentajeTexto, peso: 800, color: '#0f1d33' }], gx, gy + 10, 160, 33, 36, { alinear: 'center' })
  parrafo(ctx, capa, [{ t: 'Área afectada', peso: 500, color: '#2a3446' }], gx, gy + 38, 160, 14, 18, { alinear: 'center' })

  // ¿Qué significa?
  tarjeta(ctx, 752, 266, 296, 186, 22, { relleno: degradado(ctx, 752, 266, 1048, 452, [[0, '#ebf8e9'], [1, '#ddf1db']]), borde: '#d4ecd4', sombra: false })
  ctx.beginPath()
  ctx.arc(802, 313, 24, 0, Math.PI * 2)
  ctx.fillStyle = degradado(ctx, 780, 290, 826, 337, [[0, '#7ccc52'], [1, '#2d973c']])
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  caminoRedondeado(ctx, 799, 299, 6, 18, 3)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(802, 325, 3.4, 0, Math.PI * 2)
  ctx.fill()
  parrafo(ctx, capa, [{ t: '¿Qué ', peso: 800, color: C.tinta }, { t: 'significa?', peso: 800, color: '#1f8a45' }], 840, 322, 200, 24, 28)
  parrafo(ctx, capa, d.significado, 774, 366, 258, 16.5, 23)

  // ── Así se ve en tus plantas ─────────────────────────────────────────────────
  tarjeta(ctx, 38, 498, 527, 414, 22)
  ctx.save()
  caminoRedondeado(ctx, 70, 521, 36, 32, 6)
  ctx.fillStyle = '#11904d'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(74, 549); ctx.lineTo(84, 537); ctx.lineTo(91, 544); ctx.lineTo(96, 539); ctx.lineTo(102, 549); ctx.closePath()
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(96, 530, 3.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  parrafo(ctx, capa, [{ t: 'Así se ve en tus plantas', peso: 800, color: C.tinta }], 124, 546, 420, 23, 26)
  fotoCompleta(ctx, imgs.foto, 57, 570, 288, 325, 18)
  if (imgs.foto) {
    const etiqueta = d.etiquetaFoto
    ctx.font = `700 12px ${FUENTE}`
    const ew = ctx.measureText(etiqueta).width + 22
    tarjeta(ctx, 67, 580, ew, 24, 12, { relleno: 'rgba(255, 255, 255, 0.92)', borde: null, sombra: false })
    parrafo(ctx, capa, [{ t: etiqueta, peso: 700, color: '#0b6b35' }], 78, 596, 260, 12, 14)
  } else {
    parrafo(ctx, capa, [{ t: 'Imagen no disponible', peso: 600, color: '#ffffff' }], 201, 735, 260, 15, 18, { alinear: 'center' })
  }
  let sy = parrafo(ctx, capa, [{ t: d.tituloSintomas, peso: 700, color: C.tinta }], 362, 598, 196, 16, 20) + 20
  for (const s of d.sintomas) {
    circuloCheck(ctx, 374, sy - 6, 10)
    sy = parrafo(ctx, capa, [{ t: s, peso: 500, color: C.texto }], 395, sy, 158, 15, 21) + 14
  }

  // ── Recomendaciones ──────────────────────────────────────────────────────────
  tarjeta(ctx, 578, 498, 490, 414, 22, { relleno: degradado(ctx, 0, 498, 0, 912, [[0, '#effaef'], [1, '#e3f5e3']]), borde: '#d5edd6' })
  icono(ctx, 'bombilla', 632, 538, 36, '#16934a', { grosor: 1.9 })
  parrafo(ctx, capa, [{ t: 'Recomendaciones', peso: 800, color: C.verdeOsc }], 674, 550, 380, 27, 30)
  const recs = d.recomendaciones.slice(0, 4)
  const altoFila = 72
  const huecoFila = recs.length < 4 ? 14 : 10
  recs.forEach((r, i) => {
    const fy = 578 + i * (altoFila + huecoFila)
    tarjeta(ctx, 596, fy, 454, altoFila, 16, { relleno: 'rgba(255, 255, 255, 0.78)', borde: '#dcefdc', sombra: false })
    const tipo = iconoRecomendacion(`${r.title} ${r.body}`)
    if (tipo === 'escudo') {
      icono(ctx, 'escudo', 642, fy + 36, 38, '#0b7a3e', { relleno: true })
      icono(ctx, 'hojaEscudo', 642, fy + 36, 38, '#ffffff', { grosor: 1.7 })
    } else if (tipo === 'gota') {
      ctx.save()
      ctx.translate(642 - 19, fy + 36 - 19)
      ctx.scale(38 / 24, 38 / 24)
      ctx.fillStyle = degradado(ctx, 6, 3, 18, 21, [[0, '#5ad3f8'], [1, '#0ea5e9']])
      ctx.fill(new Path2D(P.gota))
      ctx.restore()
    } else {
      icono(ctx, tipo, 642, fy + 36, 34, '#0b7a3e', { grosor: 2.1 })
    }
    // Hasta dos líneas a 16.5 px; si el texto necesita más, letra algo menor para que quepa en la fila
    const tam = lineasDe(ctx, r.body, 340, 16.5) > 2 ? 15 : 16.5
    const interlinea = tam === 15 ? 19 : 22
    const lineas = lineasDe(ctx, r.body, 340, tam)
    const inicio = fy + altoFila / 2 - ((lineas - 1) * interlinea) / 2 + tam * 0.36
    parrafo(ctx, capa, [{ t: r.body, peso: 500, color: C.texto }], 694, inicio, 340, tam, interlinea)
  })

  // ── ¿Cuándo actuar? ──────────────────────────────────────────────────────────
  tarjeta(ctx, 38, 940, 364, 218, 22)
  icono(ctx, 'calendario', 82, 979, 31, '#138a4c', { grosor: 2 })
  icono(ctx, 'puntos', 82, 979, 31, '#138a4c', { grosor: 2.6 })
  parrafo(ctx, capa, [{ t: '¿Cuándo actuar?', peso: 800, color: C.tinta }], 116, 988, 270, 22, 26)
  tarjeta(ctx, 55, 1010, 331, 130, 16, { relleno: degradado(ctx, 55, 0, 386, 0, [[0, '#dcf3d9'], [1, '#e9f8e6']]), borde: null, sombra: false })
  icono(ctx, 'brote', 102, 1074, 50, '#13904d', { relleno: false, grosor: 2.2 })
  const [lead, resto] = d.cuando
  const ly = parrafo(ctx, capa, [{ t: lead, peso: 800, color: C.tinta }], 148, 1052, 226, 17.5, 23)
  parrafo(ctx, capa, [{ t: resto, peso: 500, color: C.texto }], 148, ly + 1, 226, 15.5, 21)

  // ── Consejos adicionales ─────────────────────────────────────────────────────
  tarjeta(ctx, 415, 940, 653, 218, 22)
  ctx.fillStyle = '#0b7a3e'
  ;[[440, 974, 7, 14], [450, 966, 7, 22], [460, 958, 7, 30]].forEach(([bx, by, bw, bh]) => {
    caminoRedondeado(ctx, bx, by, bw, bh, 1.5)
    ctx.fill()
  })
  parrafo(ctx, capa, [{ t: 'Consejos adicionales', peso: 800, color: C.tinta }], 484, 982, 400, 22, 26)
  if (imgs.maiz) ctx.drawImage(imgs.maiz, 424, 990, 202, 170)
  let cy = 1030
  for (const c of CONSEJOS) {
    circuloCheck(ctx, 661, cy - 6, 10)
    cy = parrafo(ctx, capa, [{ t: c, peso: 500, color: C.texto }], 683, cy, 370, 15.5, 21) + 14
  }

  // ── Pie ──────────────────────────────────────────────────────────────────────
  if (imgs.pie) ctx.drawImage(imgs.pie, 0, 1168, W, 259)
  tarjeta(ctx, 38, 1190, 682, 116, 20, { relleno: degradado(ctx, 38, 0, 720, 0, [[0, '#e8f6e6'], [1, '#eef9ec']]), borde: '#cfe8cf', sombra: false })
  if (imgs.manos) ctx.drawImage(imgs.manos, 58, 1206, 102, 86)
  parrafo(ctx, capa, [{ t: 'En', peso: 800, color: '#148a45' }, { t: ' AgroScan estamos contigo', peso: 800, color: C.tinta }], 176, 1246, 520, 27, 30)
  parrafo(ctx, capa, [{ t: 'Tecnología e innovación al servicio del agricultor', peso: 500, color: '#1f2a3d' }], 176, 1282, 530, 19.5, 24)
  parrafo(ctx, capa, [{ t: 'Informe generado automáticamente por AgroScan. Es un apoyo al diagnóstico y no reemplaza la revisión de un agrónomo.', peso: 600, color: '#ffffff' }], W / 2, 1414, 1000, 11, 13, { alinear: 'center' })
}

// ── Exportación ───────────────────────────────────────────────────────────────
// clase: clase del modelo (Roya, Tizon, Mancha_blanca, Fondo…); affectedPercent: % del área de la
// foto; severity: Sano | Leve | Moderada | Grave; fecha: instante del análisis; imagen: la imagen de
// detección (o la original si no la hay).
export async function exportAnalisisPDF({ clase, affectedPercent, severity, fecha, imagen }) {
  const key = diseaseKey(clase)
  const sano = key === 'sano'
  const severidad = sano ? 'Sano' : (CUANDO[severity] ? severity : 'Leve')
  const porcentaje = sano ? 0 : Number(affectedPercent) || 0
  const porcentajeTexto = `${porcentaje.toFixed(1)}%`
  const nombre = NOMBRE[key] ?? (clase || 'Sin clasificar')
  const enfermedad = MINUSCULA[key] ?? String(clase ?? '').toLowerCase()
  const guia = GUIA.find((g) => g.key === key)
  const limite = severidad === 'Leve' ? `menos del ${SEVERITY_LIMITS.moderada} %` : severidad === 'Moderada' ? `entre ${SEVERITY_LIMITS.moderada} y ${SEVERITY_LIMITS.grave} %` : `más del ${SEVERITY_LIMITS.grave} %`
  const instante = fecha ? new Date(fecha) : new Date()
  const fechaValida = Number.isNaN(instante.getTime()) ? new Date() : instante

  const d = {
    nombre,
    porcentaje,
    porcentajeTexto,
    fecha: `${fechaValida.getDate()} de ${MESES[fechaValida.getMonth()]} de ${fechaValida.getFullYear()}`,
    hora: `${String(fechaValida.getHours()).padStart(2, '0')}:${String(fechaValida.getMinutes()).padStart(2, '0')}`,
    descripcion: sano
      ? [{ t: 'No se detectaron Tizón, Roya ni Mancha blanca en la foto analizada.' }]
      : [{ t: `Se ha detectado ${enfermedad} en tus plantas de maíz. Presenta un nivel ` }, { t: NIVEL[severidad], peso: 700, color: C.tinta }, { t: ' de afectación.' }],
    significado: sano
      ? [{ t: 'El modelo no encontró zonas afectadas: ' }, { t: '0%', peso: 800, color: C.tinta }, { t: ' de la foto presenta síntomas.' }]
      : [{ t: 'Aproximadamente el ' }, { t: porcentajeTexto, peso: 800, color: C.tinta }, { t: ` de la superficie de la foto analizada presenta ${enfermedad} (nivel ${NIVEL[severidad]}: ${limite}).` }],
    colores: severidad === 'Grave' ? [[0, '#fb923c'], [1, '#dc2626']] : severidad === 'Moderada' ? [[0, '#fde047'], [1, '#f59e0b']] : [[0, '#a3e635'], [1, '#4d9a16']],
    tituloSintomas: sano ? 'Lo que encontró el modelo:' : 'Síntomas principales:',
    sintomas: sano
      ? ['Sin zonas con Tizón, Roya ni Mancha blanca.', 'Sigue revisando tus plantas con regularidad.']
      : (guia?.symptoms ?? []),
    etiquetaFoto: sano ? 'Foto analizada' : 'Detección del modelo',
    recomendaciones: recommendationsFor(clase),
    cuando: CUANDO[severidad],
  }

  // La fuente de la app debe estar cargada antes de dibujar en el canvas
  if (document.fonts?.load) {
    await Promise.all(['500', '600', '700', '800'].map((p) => document.fonts.load(`${p} 20px "Plus Jakarta Sans"`).catch(() => null)))
  }
  const [cabecera, pie, manos, maiz, logo, foto] = await Promise.all([imgCabecera, imgPie, imgManos, imgMaiz, imgLogo, imagen].map(cargar))
  const imgs = { cabecera, pie, manos, maiz, logo, foto: utilizable(foto) }

  const canvas = document.createElement('canvas')
  canvas.width = W * K
  canvas.height = H * K
  const ctx = canvas.getContext('2d')
  ctx.scale(K, K)
  const capa = []
  dibujar(ctx, capa, d, imgs)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' })
  doc.setProperties({
    title: `Informe de análisis · ${nombre}`,
    subject: 'Diagnóstico de enfermedades del maíz con inteligencia artificial',
    author: 'AgroScan',
    creator: 'AgroScan',
  })
  doc.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 215.9, 279.4, undefined, 'FAST')
  // Capa de texto invisible (permite buscar y copiar el texto del informe)
  for (const l of capa) {
    doc.setFont('helvetica', l.negrita ? 'bold' : 'normal')
    doc.setFontSize(l.tam * PT)
    doc.text(l.t, l.x * MM, l.y * MM, { renderingMode: 'invisible' })
  }

  const dia = `${fechaValida.getFullYear()}-${String(fechaValida.getMonth() + 1).padStart(2, '0')}-${String(fechaValida.getDate()).padStart(2, '0')}`
  const slug = { roya: 'Roya', tizon: 'Tizon', mancha: 'Mancha_blanca', sano: 'Sano' }[key] ?? 'Analisis'
  doc.save(`AgroScan_Informe_${slug}_${dia}.pdf`)
}
