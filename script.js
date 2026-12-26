/* ══════════════════════════════════
   LÍNEA 005 — Jaz Gonvei
   Navegación por pantallas + interacciones
   ══════════════════════════════════ */

let momentoActual = 1;

/* ── TRANSICIONES CON ESCALERA (01→02 y 04→05) ──
   Muestra la pantalla intermedia con el video del muñeco en loop,
   y tras un par de vueltas, avanza al momento siguiente usando
   la navegación normal (irA). */
function irAConTransicion(numeroDestino, tipo) {
  const idTransicion = tipo === 'sube' ? 'transicion-sube' : 'transicion-baja';
  const transicion = document.getElementById(idTransicion);
  if (!transicion) { irA(numeroDestino); return; }

  // pausa los videos del momento que se está dejando (no el de la transición)
  document.querySelectorAll('.momento video').forEach(v => v.pause());
  document.querySelectorAll('.momento').forEach(m => m.classList.remove('activo'));

  transicion.classList.add('activo');
  actualizarRuta(numeroDestino);

  const videoTransicion = transicion.querySelector('video');
  if (videoTransicion) {
    videoTransicion.currentTime = 0;
    videoTransicion.play().catch(() => {});
  }

  if (tipo === 'sube') precargarBajada();

  // duración total de la pantalla de transición (en ms): sube = 1300, baja = 1800
  const duracion = tipo === 'sube' ? 1300 : 1800;

  let terminada = false;
  const terminar = () => {
    if (terminada) return;
    terminada = true;
    clearTimeout(timer);
    transicion.removeEventListener('click', terminar);
    transicion.classList.remove('activo');
    if (videoTransicion) videoTransicion.pause();
    irA(numeroDestino);
  };
  // si la imagen de la pantalla que sigue todavía no llegó, el muñeco sigue subiendo
  // hasta que esté (como mucho 6 s) en vez de mostrar una pantalla oscura vacía
  const imagen = document.getElementById(tipo === 'sube' ? 'pano-img' : 'cole-espalda');
  if (imagen) imagen.loading = 'eager';
  const inicio = Date.now();
  let timer = setTimeout(function revisar() {
    const lista = !imagen || (imagen.complete && imagen.naturalWidth);
    if (lista || Date.now() - inicio > 6000) terminar();
    else timer = setTimeout(revisar, 150);
  }, duracion);
  // tocar durante la escalera la saltea
  transicion.addEventListener('click', terminar);
  transicionEnCurso = terminar;
}
let transicionEnCurso = null;

/* el video de la bajada no se descarga apenas abre la página:
   se precarga al subir al colectivo, o a los 4 s de cargada la página */
function precargarBajada() {
  const v = document.querySelector('#transicion-baja video');
  if (v && v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
}

/* ── CARGA POR TURNOS ──
   Primero se ve el colectivo; recién después bajan, de fondo, las pantallas que siguen.
   Lo que todavía no llegó igual se carga solo cuando la pantalla se abre (loading="lazy"). */
function traerImagenes(contenedor) {
  if (!contenedor) return Promise.resolve();
  const imgs = [...contenedor.querySelectorAll('img[data-pronto]')];
  return Promise.all(imgs.map(img => new Promise(listo => {
    img.removeAttribute('data-pronto');
    if (img.complete && img.naturalWidth) return listo();
    img.addEventListener('load', listo, { once: true });
    img.addEventListener('error', listo, { once: true });
    img.loading = 'eager';
  })));
}

function ponerPosters(contenedor) {
  if (!contenedor) return;
  contenedor.querySelectorAll('video[data-poster]').forEach(v => {
    v.poster = v.dataset.poster;
    v.removeAttribute('data-poster');
  });
}

async function cargarPorTurnos() {
  const cole = document.getElementById('cole-frente');
  if (momentoActual === 1 && cole && !(cole.complete && cole.naturalWidth)) {
    await new Promise(listo => {
      cole.addEventListener('load', listo, { once: true });
      cole.addEventListener('error', listo, { once: true });
      setTimeout(listo, 8000);
    });
  }
  const pano = document.getElementById('pano-img');
  if (pano) pano.loading = 'eager';
  const subida = document.querySelector('#transicion-sube video');
  if (subida && subida.paused) { subida.preload = 'auto'; subida.load(); }
  for (const n of [2, 3, 4, 5]) await traerImagenes(document.getElementById('momento-0' + n));
  precargarBajada();
  ponerPosters(document);
}


/* ── DESPLAZAMIENTO SUAVE entre 02 y 03 ──
   El 02 sube un poco mientras el 03 entra desde abajo,
   en lugar del corte seco. Dura lo mismo que la animación CSS (.desliza-*). */
let deslizando = null;

function deslizarEntre(origen, destino, dir) {
  const claseSale = 'desliza-sale-' + dir;
  const claseEntra = 'desliza-entra-' + dir;
  origen.classList.add(claseSale);
  destino.classList.add('activo', claseEntra);
  deslizando = {
    origen, destino, claseSale, claseEntra,
    timer: setTimeout(cerrarDeslizamiento, 450)
  };
}

function cerrarDeslizamiento() {
  if (!deslizando) return;
  const d = deslizando;
  deslizando = null;
  clearTimeout(d.timer);
  d.origen.classList.remove('activo', d.claseSale);
  d.destino.classList.remove(d.claseEntra);
}

function irA(numero) {
  const destino = document.getElementById('momento-0' + numero);
  if (!destino) return;

  // si quedó un desplazamiento 02↔03 a medias, lo cierra antes de seguir
  cerrarDeslizamiento();

  // pausa cualquier video que esté corriendo al salir del 04
  document.querySelectorAll('video').forEach(v => v.pause());

  const origen = document.querySelector('.momento.activo');
  const desliza = origen && origen !== destino &&
    ((momentoActual === 2 && numero === 3) || (momentoActual === 3 && numero === 2));

  if (desliza) {
    deslizarEntre(origen, destino, numero === 3 ? 'adelante' : 'atras');
  } else {
    document.querySelectorAll('.momento').forEach(m => m.classList.remove('activo'));
    destino.classList.add('activo');
  }
  momentoActual = numero;
  actualizarRuta(numero);

  // guarda el momento actual para que sobreviva un refresh de página
  try { sessionStorage.setItem('linea005_momento', numero); } catch (err) {}

  // si entramos al 04, dejamos el celu en el home
  if (numero === 4) {
    resetCelu();
  }

  // si entramos al 03, reseteamos la SUBE para poder repetir la interacción
  if (numero === 2) {
    resetPapel();
    resetSubeInterior();
    panoMedir();
    panoIr(0);
  }
  if (numero !== 3) {
    const m03 = document.getElementById('momento-03');
    if (m03) m03.classList.remove('en-transito');
    clearTimeout(pasajeTimer);
  }

  if (numero === 3) {
    resetSube();
  }

  // si volvemos al 01, reiniciamos la animación de llegada del cole
  if (numero === 1) {
    reiniciarAnimacionCole('cole-frente', 'm01__cole-img');
  }

  // si volvemos al 05, reiniciamos la animación de partida del cole
  if (numero === 5) {
    reiniciarAnimacionCole('cole-espalda', 'm05__cole-img');
    reiniciarAnimacionCole('m05-boleto');
  }
}

/* ── AL CARGAR LA PÁGINA: restaura el momento donde estaba el usuario ── */
function restaurarMomento() {
  let guardado = null;
  try { guardado = sessionStorage.getItem('linea005_momento'); } catch (err) {}

  const desdeLink = momentoDesdeHash();
  const numero = desdeLink || (guardado ? parseInt(guardado, 10) : 1);

  document.querySelectorAll('.momento').forEach(m => m.classList.remove('activo'));
  const destino = document.getElementById('momento-0' + numero);
  if (destino) {
    destino.classList.add('activo');
    momentoActual = numero;
    if (numero === 4) resetCelu();
  } else {
    document.getElementById('momento-01').classList.add('activo');
    momentoActual = 1;
  }
  actualizarRuta(momentoActual);
}

function reiniciarAnimacionCole(id, claseBase) {
  const img = document.getElementById(id);
  if (!img) return;
  // truco para relanzar la animación CSS: la sacamos y volvemos a poner
  img.style.animation = 'none';
  img.offsetHeight; // fuerza reflow
  img.style.animation = null;
}

function resetCelu() {
  document.querySelectorAll('.phone-app-view').forEach(app => app.style.display = 'none');
  cerrarMenusSecciones();
  const cv = document.getElementById('cv-viewer');
  if (cv) cv.classList.remove('activo');
  cerrarFichaTienda();
  const home = document.getElementById('phone-home');
  if (home) home.style.display = 'block';
  marcarAppAbierta(false);
}

function resetSube() {
  const card = document.getElementById('sube-card');
  const pantallaText = document.getElementById('pantalla-text');
  const hint = document.getElementById('sube-hint');
  if (card) {
    card.classList.remove('pagado', 'animando');
  }
  if (pantallaText) pantallaText.textContent = '';
  const tip = document.getElementById('sube-tip');
  if (tip) tip.classList.remove('oculto');
  if (hint) hint.style.opacity = '0.85';
}

/* ── INICIALIZACIÓN ── */
document.addEventListener('DOMContentLoaded', () => {
  restaurarMomento();
  initSube();
  initFiltros();
  initMediaExpand();
  initCarruseles();
  initStories();
  initVideosClickeables();
  iniciarRelojCelu();
  initPapelCV();
  initTienda();
  initChezBranding();
  initRuta();
  initBoleto();
  initMarcas();
  initVisor();
  initGestos();
  initPano();
  initEscalaCelu();
  cargarPorTurnos();
});

/* ── PAPEL CV — swipe horizontal (derecha = fuera, izquierda = vuelve) ── */
function initPapelCV() {
  const papel = document.getElementById('papel-cv');
  if (!papel) return;

  // entra con transición al cargar
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      papel.classList.add('visible');
    });
  });

  papel.addEventListener('click', () => {
    const estaFuera = papel.classList.contains('fuera');
    papel.classList.add('tocado');
    if (estaFuera) {
      // vuelve al centro
      papel.classList.remove('fuera');
      papel.classList.add('visible');
    } else {
      // sale a la derecha dejando pestaña
      papel.classList.remove('visible');
      papel.classList.add('fuera');
    }
  });
}

/* ── reinicia el papel al volver al momento 02 ── */
function resetPapel() {
  const papel = document.getElementById('papel-cv');
  if (!papel) return;
  // desactiva transition temporalmente para el reset instantáneo
  papel.style.transition = 'none';
  papel.classList.remove('visible', 'fuera', 'tocado');
  papel.offsetHeight; // fuerza reflow
  papel.style.transition = '';
  // entra de nuevo con transición
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      papel.classList.add('visible');
    });
  });
}

/* ── RELOJ REAL (hora de Argentina) en la barra de estado del celu ── */
function iniciarRelojCelu() {
  function actualizar() {
    const ahora = new Date();
    const horaArg = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(ahora);

    const el = document.getElementById('reloj-celu');
    if (el) el.textContent = horaArg;
  }
  actualizar();
  setInterval(actualizar, 30000);
}

/* ── Cualquier video de reel o carrusel abre el visor completo al tocarlo ── */
function initVideosClickeables() {
  document.querySelectorAll('.media-video, .carrusel__img').forEach(el => {
    if (el.tagName !== 'VIDEO') return;
    el.style.cursor = 'pointer';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const src = el.querySelector('source') ? el.querySelector('source').src : el.src;
      abrirVideoCompleto(src);
    });
  });
}

/* ── FILTROS DE CONTENIDO (Mini Ánima) ── */
function initFiltros() {
  const barras = document.querySelectorAll('.filtros-bar');

  barras.forEach(barra => {
    const appId = barra.dataset.app;
    const grid = document.getElementById('grid-' + appId);
    const seccionCarrusel = document.getElementById(appId + '-carrusel-section');
    const botones = barra.querySelectorAll('.filtro');

    botones.forEach(btn => {
      btn.addEventListener('click', () => {
        botones.forEach(b => b.classList.remove('filtro--activo'));
        btn.classList.add('filtro--activo');

        const filtro = btn.dataset.filtro;
        const items = grid.querySelectorAll('.media-item');

        items.forEach(item => {
          if (filtro === 'todo' || item.dataset.cat === filtro) {
            item.classList.remove('media-item--oculto');
          } else {
            item.classList.add('media-item--oculto');
          }
        });

        // la sección de carrusel se muestra solo en "Todo" o en el filtro "carrusel"
        if (seccionCarrusel) {
          seccionCarrusel.style.display = (filtro === 'todo' || filtro === 'carrusel') ? 'block' : 'none';
        }
        // si el filtro es justo "carrusel", ocultamos la grilla de fotos/videos
        if (grid) {
          grid.style.display = (filtro === 'carrusel') ? 'none' : 'grid';
        }
      });
    });
  });
}

/* ── EXPANSIÓN DE FOTO/VIDEO EN LA GRILLA ── */
function initMediaExpand() {
  document.querySelectorAll('.media-item').forEach(item => {
    if (item.querySelector('.media-caption')) return;

    const caption = document.createElement('p');
    caption.className = 'media-caption';
    caption.textContent = item.dataset.caption || '';
    item.appendChild(caption);

    item.addEventListener('click', () => {
      const yaExpandido = item.classList.contains('media-item--expandido');

      const grid = item.closest('.app-view__masonry');
      grid.querySelectorAll('.media-item--expandido').forEach(el => {
        if (el !== item) el.classList.remove('media-item--expandido');
      });

      item.classList.toggle('media-item--expandido', !yaExpandido);
    });
  });
}

/* ── INTERACCIÓN SUBE: click → animación → avanza ── */
function pagarSube() {
  const tip = document.getElementById('sube-tip');
  if (tip) tip.classList.add('oculto');
  const card = document.getElementById('sube-card');
  const pantallaText = document.getElementById('pantalla-text');
  const hint = document.getElementById('sube-hint');

  if (!card || card.classList.contains('animando')) return;

  card.classList.add('animando');
  if (hint) hint.style.opacity = '0';

  // la tarjeta "llega" al lector — cambia el texto de la pantalla
  setTimeout(() => {
    card.classList.add('pagado');
  }, 600);

  // avanza al momento 04
  clearTimeout(pasajeTimer);
  pasajeTimer = setTimeout(() => {
    irA(4);
  }, 1700);
}

function initSube() {
  // sin listeners de drag — pagarSube() se dispara directo por onclick en el HTML
}

/* ── NAVEGACIÓN DE APPS (dentro del momento 04) ── */
function abrirApp(nombre) {
  document.getElementById('phone-home').style.display = 'none';

  const apps = document.querySelectorAll('.phone-app-view');
  apps.forEach(app => app.style.display = 'none');

  marcarAppAbierta(true);
  document.body.classList.add('app-en-uso');
  const appTarget = document.getElementById('app-' + nombre);
  if (appTarget) {
    appTarget.style.display = 'flex';
    ponerPosters(appTarget);
    appTarget.querySelector('.app-view__scroll').scrollTop = 0;
    appTarget.querySelectorAll('video').forEach(v => v.play().catch(() => {}));
    requestAnimationFrame(() => appTarget.querySelectorAll('.cz__slide.activo').forEach(ajustarPlaca));
  }
}

function volverHome() {
  document.body.classList.remove('app-en-uso');
  document.querySelectorAll('video').forEach(v => v.pause());
  cerrarFichaTienda();

  const apps = document.querySelectorAll('.phone-app-view');
  apps.forEach(app => app.style.display = 'none');

  document.getElementById('phone-home').style.display = 'block';
  marcarAppAbierta(false);
}

/* ── MENÚ DESPLEGABLE DE SECCIONES (Home / CV) ── */
function toggleMenuSecciones(e) {
  e.stopPropagation();
  const dropdown = document.getElementById('phone-menu-dropdown');
  const yaAbierto = dropdown.classList.contains('abierto');
  cerrarMenusSecciones();
  if (!yaAbierto) dropdown.classList.add('abierto');
}

function cerrarMenusSecciones() {
  const dropdown = document.getElementById('phone-menu-dropdown');
  if (dropdown) dropdown.classList.remove('abierto');
}

// cierra el dropdown si se toca afuera
document.addEventListener('click', cerrarMenusSecciones);

function abrirCV() {
  const cv = document.getElementById('cv-viewer');
  cv.classList.add('activo');
  const sc = document.getElementById('cv-viewer-scroll');
  if (sc) sc.scrollTop = 0;
  marcarAppAbierta(true);
}

function cerrarCV() {
  document.getElementById('cv-viewer').classList.remove('activo');
  marcarAppAbierta(false);
}

/* ── CARRUSELES: scroll horizontal + puntitos indicadores ── */
function initCarruseles() {
  document.querySelectorAll('.carrusel').forEach(carrusel => {
    const track = carrusel.querySelector('.carrusel__track');
    const dotsWrap = carrusel.querySelector('.carrusel__dots');
    const imgs = track.querySelectorAll('.carrusel__img');

    if (dotsWrap.children.length === 0) {
      imgs.forEach((_, i) => {
        const dot = document.createElement('span');
        dot.className = 'carrusel__dot' + (i === 0 ? ' carrusel__dot--activo' : '');
        dotsWrap.appendChild(dot);
      });
    }

    const dots = dotsWrap.querySelectorAll('.carrusel__dot');

    track.addEventListener('scroll', () => {
      const index = Math.round(track.scrollLeft / track.clientWidth);
      dots.forEach((d, i) => d.classList.toggle('carrusel__dot--activo', i === index));
    });
  });
}

/* ── STORIES: visor multi-slide estilo Instagram (con video, autoavance, tap) ── */

function initStories() {
  document.querySelectorAll('.story-circle').forEach(circle => {
    circle.addEventListener('click', () => abrirStoryDesde(circle));
  });

  // gestos estilo Instagram sobre todo el visor:
  // tocar der/izq = siguiente/anterior · mantener = pausa
  // deslizar al costado = otra historia · deslizar hacia abajo = cerrar
  const viewer = document.getElementById('story-viewer');
  let ini = null, holdTimer = null, enPausa = false;
  viewer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    ini = { x: e.clientX, y: e.clientY, t: Date.now() };
    holdTimer = setTimeout(() => { enPausa = true; pausarStory(); }, 220);
  });
  const soltar = (e) => {
    if (!ini) return;
    clearTimeout(holdTimer);
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
    const fuePausa = enPausa; enPausa = false; ini = null;
    if (fuePausa && Math.abs(dx) < 50 && dy < 80) { reanudarStory(); return; }
    if (dy > 80 && dy > Math.abs(dx)) { cerrarStory(); return; }
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { cambiarGrupoStory(dx < 0 ? 1 : -1); return; }
    if (fuePausa) { reanudarStory(); return; }
    const r = viewer.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) storyAnterior(); else storySiguiente();
  };
  viewer.addEventListener('pointerup', soltar);
  viewer.addEventListener('pointercancel', () => { clearTimeout(holdTimer); if (enPausa) reanudarStory(); enPausa = false; ini = null; });
}

function abrirStoryDesde(circle) {
  const grupo = [...circle.closest('.stories-bar').querySelectorAll('.story-circle')];
  storyState.grupo = grupo;
  storyState.grupoIndex = grupo.indexOf(circle);
  // algunas marcas muestran sus historias sin audio (sin botón de sonido)
  storyState.sinAudio = circle.closest('.stories-bar').hasAttribute('data-sin-audio');
  document.getElementById('story-viewer').classList.toggle('sin-audio', storyState.sinAudio);
  abrirStory(JSON.parse(circle.dataset.slides));
}

function cambiarGrupoStory(paso) {
  const g = storyState.grupo || [];
  const sig = storyState.grupoIndex + paso;
  if (sig < 0 || sig >= g.length) { cerrarStory(); return; }
  storyState.grupoIndex = sig;
  abrirStory(JSON.parse(g[sig].dataset.slides));
}

function abrirStory(slides) {
  document.querySelectorAll('video').forEach(v => v.pause());

  storyState.slides = slides;
  storyState.index = 0;

  const viewer = document.getElementById('story-viewer');
  const slidesWrap = document.getElementById('story-slides');
  const progressWrap = document.getElementById('story-progress-wrap');

  slidesWrap.innerHTML = '';
  progressWrap.innerHTML = '';

  slides.forEach((slide, i) => {
    let el;
    if (slide.tipo === 'video') {
      el = document.createElement('video');
      el.src = slide.src;
      el.muted = true;
      el.playsInline = true;
      el.preload = i === 0 ? 'auto' : 'metadata';
    } else {
      el = document.createElement('img');
      el.src = slide.src;
      el.decoding = 'async';
    }
    el.draggable = false;
    el.className = 'story-viewer__slide' + (i === 0 ? ' activo' : '');
    el.id = 'story-slide-' + i;
    slidesWrap.appendChild(el);

    const bar = document.createElement('div');
    bar.className = 'story-viewer__bar';
    bar.id = 'story-bar-' + i;
    bar.innerHTML = '<div class="story-viewer__bar-fill"></div>';
    progressWrap.appendChild(bar);
  });

  viewer.classList.add('activo');
  mostrarSlide(0);
}

let storyState = { slides: [], index: 0, timer: null, sonidoActivo: false, grupo: [], grupoIndex: 0, fin: 0, resto: 0 };

function arrancarTimerStory(ms) {
  clearTimeout(storyState.timer);
  storyState.fin = Date.now() + ms;
  storyState.timer = setTimeout(storySiguiente, ms);
}

function mostrarSlide(i) {
  clearTimeout(storyState.timer);

  const slides = document.querySelectorAll('.story-viewer__slide');
  const bars = document.querySelectorAll('.story-viewer__bar');
  const sonidoBtn = document.getElementById('story-sound-btn');

  slides.forEach((s, idx) => {
    s.classList.toggle('activo', idx === i);
    if (s.tagName === 'VIDEO' && idx !== i) s.pause();
  });

  bars.forEach((b, idx) => {
    b.classList.remove('story-viewer__bar--activa', 'story-viewer__bar--completa');
    const fill = b.querySelector('.story-viewer__bar-fill');
    fill.style.animation = 'none';
    if (idx < i) b.classList.add('story-viewer__bar--completa');
  });

  storyState.index = i;
  const esVideo = storyState.slides[i].tipo === 'video';

  sonidoBtn.classList.toggle('visible', esVideo);
  sonidoBtn.textContent = storyState.sonidoActivo ? '🔊' : '🔇';

  const fill = bars[i].querySelector('.story-viewer__bar-fill');
  const correr = (duracion) => {
    if (storyState.index !== i) return;
    bars[i].classList.add('story-viewer__bar--activa');
    fill.style.animation = `story-progress ${duracion}ms linear forwards`;
    arrancarTimerStory(duracion);
  };

  if (esVideo) {
    // el video dura lo que dura el clip (como en Instagram), con tope de 30 s
    const v = slides[i];
    v.currentTime = 0;
    v.muted = storyState.sinAudio || !storyState.sonidoActivo;
    const empezar = () => { v.play().catch(() => {}); correr(Math.min(30, v.duration || 10) * 1000); };
    if (v.readyState >= 1) empezar(); else v.addEventListener('loadedmetadata', empezar, { once: true });
  } else {
    correr(6000);
  }
  // precarga la siguiente para que no tarde al pasar
  const sig = slides[i + 1];
  if (sig && sig.tagName === 'VIDEO') sig.preload = 'auto';
}

function pausarStory() {
  clearTimeout(storyState.timer);
  storyState.resto = Math.max(0, storyState.fin - Date.now());
  const fill = document.querySelector('.story-viewer__bar--activa .story-viewer__bar-fill');
  if (fill) fill.style.animationPlayState = 'paused';
  const v = document.querySelector('video.story-viewer__slide.activo');
  if (v) v.pause();
}

function reanudarStory() {
  const fill = document.querySelector('.story-viewer__bar--activa .story-viewer__bar-fill');
  if (fill) fill.style.animationPlayState = 'running';
  const v = document.querySelector('video.story-viewer__slide.activo');
  if (v) v.play().catch(() => {});
  arrancarTimerStory(storyState.resto || 1);
}

function toggleSonidoStory(e) {
  if (e) e.stopPropagation();
  if (storyState.sinAudio) return;
  storyState.sonidoActivo = !storyState.sonidoActivo;
  const slideActivo = document.querySelector('.story-viewer__slide.activo');
  if (slideActivo && slideActivo.tagName === 'VIDEO') slideActivo.muted = !storyState.sonidoActivo;
  document.getElementById('story-sound-btn').textContent = storyState.sonidoActivo ? '🔊' : '🔇';
}

function storySiguiente() {
  if (storyState.index < storyState.slides.length - 1) mostrarSlide(storyState.index + 1);
  else cambiarGrupoStory(1);
}

function storyAnterior() {
  if (storyState.index > 0) mostrarSlide(storyState.index - 1);
  else if (storyState.grupoIndex > 0) cambiarGrupoStory(-1);
  else mostrarSlide(0);
}

function cerrarStory() {
  clearTimeout(storyState.timer);
  document.querySelectorAll('.story-viewer__slide').forEach(s => {
    if (s.tagName === 'VIDEO') s.pause();
  });
  document.getElementById('story-viewer').classList.remove('activo');
}

/* ── VIDEO EN PANTALLA COMPLETA CON SONIDO (reels, carrusel-video, etc) ── */
function abrirVideoCompleto(src) {
  // pausa todo lo que esté sonando/jugando en la app
  document.querySelectorAll('video').forEach(v => v.pause());

  const viewer = document.getElementById('video-viewer');
  const videoEl = document.getElementById('video-viewer-el');
  videoEl.src = src;
  videoEl.muted = false;
  videoEl.controls = true;
  viewer.classList.add('activo');
  videoEl.play().catch(() => {});
}

function cerrarVideoCompleto() {
  const viewer = document.getElementById('video-viewer');
  const videoEl = document.getElementById('video-viewer-el');
  videoEl.pause();
  videoEl.src = '';
  viewer.classList.remove('activo');
}


/* ── TIENDA WEB DE MINI ÁNIMA (.tn) ──
   Pestañas Invierno / Verano + ficha de producto con galería.
   Las fotos vienen directo de minianima.com.ar (ver comentario en index.html). */
function initTienda() {
  const tienda = document.querySelector('.tn');
  if (!tienda) return;

  const tabs = tienda.querySelectorAll('.tn__tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.toggle('tn__tab--activo', t === tab));
      const temporada = tab.dataset.temporada;
      tienda.querySelectorAll('.tn__item').forEach(item => {
        item.style.display = item.dataset.temporada === temporada ? '' : 'none';
      });
    });
  });

  // cada producto muestra todas sus fotos en la grilla: se deslizan ahí mismo
  // (los puntitos avisan que hay más) y al tocar una se abre en grande en el visor
  tienda.querySelectorAll('.tn__item').forEach(boton => {
    let fotos = [];
    try { fotos = JSON.parse(boton.dataset.fotos); } catch (err) {}
    const nombre = boton.dataset.nombre;

    const item = document.createElement('div');
    for (const attr of boton.attributes) item.setAttribute(attr.name, attr.value);

    const track = document.createElement('div');
    track.className = 'carrusel__track tn__fotos';
    fotos.forEach((src, i) => {
      const img = document.createElement('img');
      img.className = 'carrusel__img tn__foto';
      img.src = src.replace('-1024-1024.webp', '-480-0.webp');
      img.dataset.grande = src;
      img.alt = nombre + ' · ' + (i + 1);
      img.loading = 'lazy';
      img.draggable = false;
      // si la primera foto ya no existe en la web, el producto se dio de baja: se saca entero.
      // si falla otra foto, se saca solo esa (nunca queda un cuadro vacío)
      img.onerror = () => {
        if (i === 0) { item.remove(); return; }
        img.remove();
        actualizarIndicadores();
      };
      track.appendChild(img);
    });
    item.appendChild(track);

    const cuenta = document.createElement('span');
    cuenta.className = 'tn__cuenta';
    const dots = document.createElement('div');
    dots.className = 'tn__dots';
    item.appendChild(cuenta);
    item.appendChild(dots);

    // contador "1/4" y puntitos según las fotos que realmente quedan
    function actualizarIndicadores() {
      const total = track.querySelectorAll('.tn__foto').length;
      const idx = Math.min(total - 1, Math.round(track.scrollLeft / (track.clientWidth || 1)));
      cuenta.hidden = dots.hidden = total < 2;
      cuenta.textContent = (idx + 1) + '/' + total;
      if (dots.children.length !== total) {
        dots.innerHTML = '';
        for (let i = 0; i < total; i++) dots.appendChild(document.createElement('i'));
      }
      [...dots.children].forEach((d, i) => d.classList.toggle('activo', i === idx));
    }
    actualizarIndicadores();
    track.addEventListener('scroll', actualizarIndicadores);

    const etiqueta = document.createElement('span');
    etiqueta.className = 'tn__item-nombre';
    etiqueta.textContent = nombre;
    item.appendChild(etiqueta);

    boton.replaceWith(item);
  });
}

function abrirFichaTienda(nombre, fotos) {
  const ficha = document.getElementById('tn-ficha');
  const track = document.getElementById('tn-ficha-track');
  const dotsWrap = document.getElementById('tn-ficha-dots');
  if (!ficha || !track) return;

  track.innerHTML = '';
  dotsWrap.innerHTML = '';
  fotos.forEach((src, i) => {
    const img = document.createElement('img');
    img.className = 'carrusel__img';
    img.src = src;
    img.alt = nombre + ' · ' + (i + 1);
    track.appendChild(img);

    const dot = document.createElement('span');
    dot.className = 'carrusel__dot' + (i === 0 ? ' carrusel__dot--activo' : '');
    dotsWrap.appendChild(dot);
  });
  dotsWrap.style.display = fotos.length > 1 ? '' : 'none';

  track.onscroll = () => {
    const index = Math.round(track.scrollLeft / track.clientWidth);
    dotsWrap.querySelectorAll('.carrusel__dot').forEach((d, i) => d.classList.toggle('carrusel__dot--activo', i === index));
  };

  document.getElementById('tn-ficha-nombre').textContent = nombre;
  ficha.classList.add('activo');
  track.scrollLeft = 0;
  ficha.querySelector('.tn-ficha__scroll').scrollTop = 0;
}

function cerrarFichaTienda() {
  const ficha = document.getElementById('tn-ficha');
  if (ficha) ficha.classList.remove('activo');
}


/* ── CHEZ: DESARROLLO DE MARCA ANIMADO (.cz) ──
   Avanza solo cada DURACION ms mientras está a la vista; tap a la izquierda vuelve, a la derecha avanza. */
function initChezBranding() {
  // corre en todas las placas animadas (.cz): CHEZ y los flashes de cada app
  document.querySelectorAll('.cz').forEach(setupFlash);
}

function setupFlash(cz) {
  // ms por placa (más tiempo para leer; tap para pasar antes). Una placa puede pedir otro tiempo con data-duracion
  const DURACION = Number(cz.dataset.duracion) || 11000;
  const slides = cz.querySelectorAll('.cz__slide');
  const barras = cz.querySelectorAll('.cz__progress i');
  let actual = 0, timer = null, visible = false;
  cz.style.setProperty('--cz-dur', DURACION + 'ms');

  function mostrar(i) {
    const anterior = actual;
    const adelante = i > anterior || (anterior === slides.length - 1 && i === slides.length);
    actual = (i + slides.length) % slides.length;
    slides.forEach((sl, idx) => {
      sl.classList.remove('activo', 'cz-vuela', 'cz-vuelve');
      // la que sale arrastrada conserva su posición para salir volando desde ahí
      if (!(adelante && idx === anterior && anterior !== actual)) sl.style.transform = '';
      if (idx === actual) sl.classList.add('activo');
    });
    // tarjetas apiladas: al avanzar, la de adelante sale volando y deja ver la de abajo;
    // al volver, la anterior regresa volando a su lugar
    if (anterior !== actual && slides[anterior]) {
      if (adelante) {
        const sale = slides[anterior];
        sale.classList.add('cz-vuela');
        setTimeout(() => { sale.classList.remove('cz-vuela'); sale.style.transform = ''; }, 650);
      } else {
        slides[actual].classList.add('cz-vuelve');
        setTimeout(() => slides[actual] && slides[actual].classList.remove('cz-vuelve'), 650);
      }
    }
    ajustarPlaca(slides[actual]);
    barras.forEach((b, idx) => {
      b.classList.remove('activo', 'lleno');
      b.offsetWidth; // reinicia la animación de la barra
      if (idx < actual) b.classList.add('lleno');
      if (idx === actual) b.classList.add('activo');
    });
    programar();
  }
  function programar() {
    clearTimeout(timer);
    if (visible) timer = setTimeout(() => mostrar(actual + 1), DURACION);
  }

  cz.querySelector('.cz__tap--izq').addEventListener('click', () => mostrar(actual - 1));
  cz.querySelector('.cz__tap--der').addEventListener('click', () => mostrar(actual + 1));

  // deslizar como un carrusel: la tarjeta sigue al dedo o al mouse;
  // a la izquierda pasa a la siguiente, a la derecha vuelve a la anterior
  let x0 = null, y0 = null, dx = 0, horizontal = null, arrastrada = false;
  cz.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; horizontal = null; arrastrada = false;
  });
  window.addEventListener('pointermove', e => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horizontal = Math.abs(dx) > Math.abs(dy);
    if (!horizontal) return;
    if (!arrastrada) { arrastrada = true; clearTimeout(timer); cz.classList.add('cz--arrastrando'); }
    const sl = slides[actual];
    if (sl) sl.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx * 0.04) + 'deg)';
  });
  const soltar = () => {
    if (x0 === null) return;
    x0 = null;
    if (!arrastrada) return;
    cz.classList.remove('cz--arrastrando');
    if (dx < -50) mostrar(actual + 1);
    else if (dx > 50) mostrar(actual - 1);
    else { if (slides[actual]) slides[actual].style.transform = ''; programar(); }
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  // si se arrastró, el clic que viene después no cuenta como toque
  cz.addEventListener('click', e => { if (arrastrada) { e.stopPropagation(); e.preventDefault(); arrastrada = false; } }, true);
  // trackpad: deslizar con dos dedos de costado
  let ruedaLibre = true;
  cz.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) < 20 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!ruedaLibre) return;
    ruedaLibre = false; setTimeout(() => { ruedaLibre = true; }, 700);
    mostrar(actual + (e.deltaX > 0 ? 1 : -1));
  }, { passive: false });

  // solo corre cuando está en pantalla (al salir de la app o hacer scroll, se pausa)
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      entries.forEach(e => {
        const antes = visible;
        visible = e.isIntersecting;
        cz.classList.toggle('cz--pausa', !visible);
        if (visible && !antes) mostrar(0);
        if (!visible) clearTimeout(timer);
      });
    }, { threshold: 0.5 }).observe(cz);
  } else {
    visible = true;
  }
  mostrar(0);
}


/* ══════════════════════════════════
   FLUJO: recorrido de paradas, links directos y boleto de contacto
   ══════════════════════════════════ */
const PARADAS_HASH = { 1: 'inicio', 2: 'sobre-mi', 3: 'sube', 4: 'trabajos', 5: 'contacto' };

function momentoDesdeHash() {
  const h = (location.hash || '').replace('#', '');
  if (h === 'subida') return 1; // links viejos
  const n = Object.keys(PARADAS_HASH).find(k => PARADAS_HASH[k] === h);
  return n ? parseInt(n, 10) : null;
}

function actualizarRuta(numero) {
  document.body.dataset.momento = numero;
  const parada = numero === 3 ? 2 : numero; // la SUBE es el pasaje entre Sobre mí y Trabajos
  document.querySelectorAll('.ruta__paradas li').forEach(li => {
    const ir = parseInt(li.dataset.ir, 10);
    li.classList.toggle('activa', ir === parada);
    li.classList.toggle('hecha', ir < parada);
    const b = li.querySelector('button');
    if (b) b.setAttribute('aria-current', ir === parada ? 'step' : 'false');
  });
  document.body.classList.toggle('en-05', numero === 5);
  try { history.replaceState(null, '', '#' + PARADAS_HASH[numero]); } catch (err) {}
  cerrarBoleto();
  cerrarMarcas();
}

function initRuta() {
  document.querySelectorAll('.ruta__paradas button').forEach(b => {
    b.addEventListener('click', () => {
      const n = parseInt(b.dataset.ir, 10);
      if (n !== momentoActual) irA(n);
    });
  });
  window.addEventListener('hashchange', () => {
    const n = momentoDesdeHash();
    if (n && n !== momentoActual) irA(n);
  });
}

function marcarAppAbierta(abierta) {
  const m04 = document.getElementById('momento-04');
  if (m04) m04.classList.toggle('app-abierta', abierta);
}

function abrirBoleto() {
  const chip = document.getElementById('boleto-chip');
  const boleto = document.getElementById('boleto');
  if (!chip || !boleto) return;
  boleto.hidden = false;
  chip.setAttribute('aria-expanded', 'true');
}

function cerrarBoleto() {
  const chip = document.getElementById('boleto-chip');
  const boleto = document.getElementById('boleto');
  if (!chip || !boleto) return;
  boleto.hidden = true;
  chip.setAttribute('aria-expanded', 'false');
}

function initBoleto() {
  const chip = document.getElementById('boleto-chip');
  const boleto = document.getElementById('boleto');
  if (!chip || !boleto) return;
  chip.addEventListener('click', e => {
    e.stopPropagation();
    boleto.hidden ? abrirBoleto() : cerrarBoleto();
  });
  boleto.addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', cerrarBoleto);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarBoleto(); });
}


/* ══════════════════════════════════
   VISOR GRANDE — tocás una foto o video de un carrusel / grilla y se abre a pantalla completa,
   con flechas para recorrer el resto de esa misma pieza
   ══════════════════════════════════ */
let visorItems = [];
let visorIndice = 0;
let visorArrastro = false;

function srcDe(el) {
  if (el.tagName === 'VIDEO') {
    const s = el.querySelector('source');
    return { tipo: 'video', src: s ? s.src : el.currentSrc || el.src, poster: el.poster || '' };
  }
  // data-grande: versión en alta para el visor (la grilla usa una más liviana)
  return { tipo: 'img', src: el.dataset.grande || el.currentSrc || el.src, alt: el.alt || '' };
}

function abrirVisor(items, indice) {
  visorItems = items; visorIndice = indice;
  document.querySelectorAll('video').forEach(v => v.pause());
  document.getElementById('visor').hidden = false;
  mostrarEnVisor();
}

function mostrarEnVisor() {
  const cont = document.getElementById('visor-media');
  const it = visorItems[visorIndice];
  cont.innerHTML = '';
  let el;
  if (it.tipo === 'video') {
    el = document.createElement('video');
    if (it.poster) el.poster = it.poster;
    el.preload = 'auto'; el.controls = true; el.playsInline = true; el.autoplay = true;
    el.src = it.src;
  } else {
    el = document.createElement('img');
    el.src = it.src; el.alt = it.alt;
  }
  el.draggable = false;
  cont.appendChild(el);
  const varios = visorItems.length > 1;
  document.getElementById('visor-ant').hidden = !varios;
  document.getElementById('visor-sig').hidden = !varios;
  document.getElementById('visor-cuenta').textContent = varios ? (visorIndice + 1) + ' / ' + visorItems.length : '';
}

function moverVisor(paso) {
  if (visorItems.length < 2) return;
  visorIndice = (visorIndice + paso + visorItems.length) % visorItems.length;
  mostrarEnVisor();
}

function cerrarVisor() {
  const visor = document.getElementById('visor');
  if (!visor || visor.hidden) return;
  visor.hidden = true;
  document.getElementById('visor-media').innerHTML = '';
}

function initVisor() {
  const visor = document.getElementById('visor');
  if (!visor) return;
  document.getElementById('visor-cerrar').addEventListener('click', cerrarVisor);
  document.getElementById('visor-ant').addEventListener('click', e => { e.stopPropagation(); moverVisor(-1); });
  document.getElementById('visor-sig').addEventListener('click', e => { e.stopPropagation(); moverVisor(1); });
  visor.addEventListener('click', e => {
    if (visorArrastro) { visorArrastro = false; return; }
    if (e.target === visor || e.target.id === 'visor-media') cerrarVisor();
  });

  // deslizar con el dedo: al costado cambia de pieza, hacia abajo cierra
  const media = document.getElementById('visor-media');
  let ini = null;
  media.addEventListener('pointerdown', e => {
    // la barra de controles del video (abajo) queda libre para adelantar/atrasar
    if (e.target.tagName === 'VIDEO' && e.clientY > e.target.getBoundingClientRect().bottom - 64) { ini = null; return; }
    ini = { x: e.clientX, y: e.clientY };
  });
  media.addEventListener('pointermove', e => {
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
    const el = media.firstElementChild;
    if (el && (Math.abs(dx) > 8 || dy > 8)) {
      el.style.transition = 'none';
      el.style.transform = Math.abs(dx) >= dy ? `translateX(${dx}px)` : `translateY(${Math.max(0, dy)}px)`;
      el.style.opacity = Math.abs(dx) >= dy ? 1 : String(Math.max(0.4, 1 - dy / 400));
    }
  });
  const soltarVisor = e => {
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y; ini = null;
    const el = media.firstElementChild;
    const volver = () => { if (el) { el.style.transition = 'transform .2s ease, opacity .2s ease'; el.style.transform = ''; el.style.opacity = ''; } };
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && visorItems.length > 1) { visorArrastro = true; moverVisor(dx < 0 ? 1 : -1); return; }
    if (dy > 90 && dy > Math.abs(dx)) { visorArrastro = true; cerrarVisor(); return; }
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) visorArrastro = true;
    volver();
  };
  media.addEventListener('pointerup', soltarVisor);
  media.addEventListener('pointercancel', e => { ini = null; const el = media.firstElementChild; if (el) { el.style.transform = ''; el.style.opacity = ''; } });
  document.addEventListener('keydown', e => {
    if (visor.hidden) return;
    if (e.key === 'Escape') cerrarVisor();
    if (e.key === 'ArrowLeft') moverVisor(-1);
    if (e.key === 'ArrowRight') moverVisor(1);
  });

  // se engancha antes que los clics viejos (captura), solo dentro de las apps del celu
  document.addEventListener('click', e => {
    const el = e.target.closest('.phone-app-view .carrusel__img, .tn-ficha .carrusel__img, .phone-app-view .app-view__masonry .media-item img, .phone-app-view .app-view__masonry .media-item video');
    if (!el) return;
    const grupo = el.closest('.carrusel__track') || el.closest('.app-view__masonry');
    const piezas = grupo
      ? Array.from(grupo.querySelectorAll('.carrusel__img, .media-item img, .media-item video'))
      : [el];
    e.preventDefault();
    e.stopPropagation();
    abrirVisor(piezas.map(srcDe), Math.max(0, piezas.indexOf(el)));
  }, true);
}


/* ══════════════════════════════════
   NAVEGACIÓN v2
   - En el interior (02) tocar la SUBE paga el boleto: pasa por el lector (03) y llega al viaje (04)
   - Avanzar / retroceder con flechas del teclado, rueda del mouse (01-02) o deslizando (01-02)
   ══════════════════════════════════ */
let pasajeTimer = null;

function resetSubeInterior() {
  const card = document.getElementById('m02-sube');
  if (card) card.classList.remove('pagando');
  const tip = document.querySelector('.m02__tip');
  if (tip) tip.classList.remove('oculto');
}

function pagarDesdeInterior() {
  const card = document.getElementById('m02-sube');
  if (!card || card.classList.contains('pagando')) return;
  // destino: el centro de la zona "apoye su tarjeta" del lector en la panorámica
  const img = document.getElementById('pano-img');
  if (img) {
    const r = img.getBoundingClientRect(), c = card.getBoundingClientRect();
    const tx = r.left + PANO_X_LECTOR * r.width, ty = r.top + PANO_Y_LECTOR * r.height;
    card.style.setProperty('--sube-destino', 'translate(' + (tx - (c.left + c.width / 2)) + 'px,' + (ty - (c.top + c.height / 2)) + 'px) scale(0.8) rotate(-4deg)');
  }
  card.classList.add('pagando');
  const tip = document.querySelector('.m02__tip');
  if (tip) tip.classList.add('oculto');
  clearTimeout(pasajeTimer);
  pasajeTimer = setTimeout(() => irA(4), 1300);
}

/* ── PANORÁMICA: 0 = interior (derecha de la imagen), 1 = lector de SUBE (izquierda) ──
   La imagen mide 3:1. Se escala para cubrir la pantalla y se mueve en X.
   FOCO_* = qué parte de la imagen queda al centro de la pantalla (0 = borde izq, 1 = borde der). */
const PANO_FOCO_INTERIOR = 0.655;
const PANO_FOCO_LECTOR = 0.25;
const PANO_X_LECTOR = 0.248; // centro del lector dentro de la imagen
const PANO_Y_LECTOR = 0.70;  // altura de la zona "apoye su tarjeta"
const PANO_PROPORCION = 2172 / 724;
let panoPos = 0;
let panoGeo = { W: 0, x: [0, 0] };

function panoMedir() {
  const vw = window.innerWidth, vh = window.innerHeight;
  let W = Math.max(vh * PANO_PROPORCION, vw * 1.25);
  const H = W / PANO_PROPORCION;
  const top = (vh - H) / 2;
  const encuadre = f => Math.min(0, Math.max(vw - W, vw / 2 - f * W));
  panoGeo = { W, x: [encuadre(PANO_FOCO_INTERIOR), encuadre(PANO_FOCO_LECTOR)] };
  const img = document.getElementById('pano-img');
  const track = document.getElementById('pano-track');
  const papel = document.getElementById('pano-papel');
  if (img) { img.style.width = W + 'px'; img.style.height = H + 'px'; img.style.top = top + 'px'; }
  if (track) { track.style.width = W + 'px'; track.style.height = vh + 'px'; }
  // el papel queda centrado en pantalla cuando se mira el interior
  if (papel) { papel.style.width = vw + 'px'; papel.style.left = (-panoGeo.x[0]) + 'px'; }
  // la SUBE y la aclaración quedan justo debajo del lector
  const pago = document.getElementById('pano-pago');
  if (pago) pago.style.left = (panoGeo.x[1] + PANO_X_LECTOR * W) + 'px';
}

function panoIr(pos) {
  panoPos = pos;
  const track = document.getElementById('pano-track');
  if (track) track.style.transform = 'translateX(' + panoGeo.x[pos] + 'px)';
  const m02 = document.getElementById('momento-02');
  if (m02) m02.classList.toggle('en-lector', pos === 1);
}

function initPano() {
  const pano = document.getElementById('pano');
  const track = document.getElementById('pano-track');
  if (!pano || !track) return;
  panoMedir(); panoIr(panoPos);
  window.addEventListener('resize', () => {
    track.style.transition = 'none'; panoMedir(); panoIr(panoPos);
    track.offsetHeight; track.style.transition = '';
  });
  let x0 = null, y0 = null, base = 0, dx = 0, movido = false, horizontal = null;

  pano.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; movido = false; horizontal = null;
    base = panoGeo.x[panoPos];
  });
  window.addEventListener('pointermove', e => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horizontal = Math.abs(dx) > Math.abs(dy);
    if (!horizontal) return;
    movido = true;
    pano.classList.add('arrastrando');
    const min = panoGeo.x[0], max = panoGeo.x[1];
    let x = base + dx;
    if (x > max) x = max + (x - max) * 0.3;
    if (x < min) x = min + (x - min) * 0.3; // resistencia en los bordes
    track.style.transform = 'translateX(' + x + 'px)';
  });
  const soltar = () => {
    if (x0 === null) return;
    x0 = null;
    pano.classList.remove('arrastrando');
    if (!movido) return;
    const umbral = window.innerWidth * 0.12;
    // desde el interior, arrastrar para cualquier lado lleva a la SUBE (nunca vuelve al inicio)
    if (panoPos === 0 && Math.abs(dx) > umbral) panoIr(1);
    else if (panoPos === 1 && dx < -umbral) panoIr(0);
    else panoIr(panoPos);
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  pano.addEventListener('click', e => { if (movido) { e.stopPropagation(); e.preventDefault(); movido = false; } }, true);
}

function avanzar() {
  if (momentoActual === 1) irAConTransicion(2, 'sube');
  else if (momentoActual === 2) { panoPos === 0 ? panoIr(1) : pagarDesdeInterior(); }
  else if (momentoActual === 3) irA(4);
  else if (momentoActual === 4) irAConTransicion(5, 'baja');
}

function retroceder() {
  if (momentoActual === 5) irA(4);
  else if (momentoActual === 4 || momentoActual === 3) irA(2);
  else if (momentoActual === 2) { panoPos === 1 ? panoIr(0) : irA(1); }
}

function hayCapaAbierta() {
  const visor = document.getElementById('visor');
  const story = document.getElementById('story-viewer');
  const boleto = document.getElementById('boleto');
  return (visor && !visor.hidden) || (story && story.classList.contains('activo')) || (boleto && !boleto.hidden)
    || !(document.getElementById('marcas') || {hidden: true}).hidden
    || document.querySelector('.transicion.activo');
}

function initGestos() {
  // el pasaje por el lector también se puede saltear tocando
  const m03 = document.getElementById('momento-03');
  if (m03) m03.addEventListener('click', e => {
    if (m03.classList.contains('en-transito') && !e.target.closest('.m03__card')) { clearTimeout(pasajeTimer); irA(4); }
  });

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea')) return;
    const t = document.querySelector('.transicion.activo');
    if (t && transicionEnCurso && ['ArrowRight', 'ArrowDown', ' ', 'Enter'].includes(e.key)) { transicionEnCurso(); return; }
    if (hayCapaAbierta()) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); avanzar(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); retroceder(); }
  });

  // rueda y deslizar solo en las escenas sin scroll propio (01 y 02)
  let bloqueado = false;
  const paso = dir => {
    if (bloqueado || hayCapaAbierta() || ![1, 2].includes(momentoActual)) return;
    bloqueado = true; setTimeout(() => { bloqueado = false; }, 1200);
    dir > 0 ? avanzar() : retroceder();
  };
  window.addEventListener('wheel', e => {
    const deCostado = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const d = deCostado ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 25) return;
    // en el colectivo, el trackpad desliza entre el interior y la SUBE; nunca vuelve al inicio
    if (momentoActual === 2 && !hayCapaAbierta()) {
      if (bloqueado) return;
      if (panoPos === 0) {
        if (deCostado || d > 0) { bloqueado = true; setTimeout(() => { bloqueado = false; }, 1200); panoIr(1); }
      } else if (deCostado ? d > 0 : d < 0) {
        bloqueado = true; setTimeout(() => { bloqueado = false; }, 1200); panoIr(0);
      } else if (!deCostado && d > 0) paso(1);
      return;
    }
    paso(d > 0 ? 1 : -1);
  }, { passive: true });

  let y0 = null, x0 = null;
  window.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive: true });
  window.addEventListener('touchend', e => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0, dx = e.changedTouches[0].clientX - x0;
    y0 = null;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5 && momentoActual === 1) paso(dy < 0 ? 1 : -1);
  }, { passive: true });
}


/* ── PC: el celu se escala para aprovechar todo el alto libre (entre la barra de arriba y PARADA) ── */
function initEscalaCelu() {
  const calcular = () => {
    if (window.innerWidth <= 600) { document.documentElement.style.removeProperty('--cel-escala'); return; }
    const libre = window.innerHeight - 52 - 60; // barra de arriba + botón PARADA
    const escala = Math.max(0.6, Math.min(1.25, libre / 740, (window.innerWidth - 40) / 360));
    document.documentElement.style.setProperty('--cel-escala', escala.toFixed(3));
  };
  calcular();
  window.addEventListener('resize', calcular);
}

/* las apps nunca quedan corridas de costado (ni por un foco o un gesto raro) */
document.addEventListener('scroll', e => {
  const el = e.target;
  if (el && el.classList && el.classList.contains('app-view__scroll') && el.scrollLeft !== 0) el.scrollLeft = 0;
}, true);

/* ══════════════════════════════════
   MENÚ LATERAL — trabajos + contacto: cada marca lleva al celu (04)
   y abre su app; el contacto queda en el mismo panel
   ══════════════════════════════════ */
function cerrarMarcas() { /* el menú de marcas ahora vive dentro del menú lateral */ }

function irAMarca(nombre) {
  if (momentoActual !== 4) irA(4);
  abrirApp(nombre);
}

function initMarcas() {
  const menu = document.getElementById('boleto');
  if (!menu) return;
  menu.querySelectorAll('[data-app]').forEach(b => {
    b.addEventListener('click', () => { cerrarBoleto(); irAMarca(b.dataset.app); });
  });
  const cerrar = document.getElementById('menu-cerrar');
  if (cerrar) cerrar.addEventListener('click', cerrarBoleto);
}

/* Seguro para celulares chicos: si el texto de una placa no entra, achica su contenido
   (hasta un 70%) en vez de dejarlo cortado */
// Ancho de tarjeta para el que están pensados los textos. En pantallas más bajas (por ejemplo el
// navegador interno de LinkedIn) la tarjeta se angosta y todo su contenido se achica parejo.
const CZ_ANCHO_BASE = 262;

// algunos navegadores internos de Android agrandan la letra por su cuenta: se mide cuánto
function factorLetra() {
  const p = document.createElement('div');
  p.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;height:1em;width:1em;line-height:1';
  document.body.appendChild(p);
  const f = p.offsetHeight / 100;
  p.remove();
  return f > 1.02 ? f : 1;
}

function ajustarPlaca(sl) {
  if (!sl) return;
  const cz = sl.closest('.cz');
  if (!cz || !cz.clientWidth) return;
  sl.style.zoom = Math.min(1, cz.clientWidth / CZ_ANCHO_BASE) / factorLetra();
  const hijos = [...sl.children].filter(c => !c.classList.contains('cz__num'));
  hijos.forEach(c => { c.style.zoom = ''; });
  if (!sl.clientHeight) return;
  let z = 1;
  while (sl.scrollHeight > sl.clientHeight + 2 && z > 0.7) {
    z -= 0.05;
    hijos.forEach(c => { c.style.zoom = z; });
  }
}
function ajustarPlacas() {
  document.querySelectorAll('.cz__slide.activo').forEach(ajustarPlaca);
}
window.addEventListener('resize', ajustarPlacas);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustarPlacas);
