# Tarea 3D Canvas - Web de Bailes (Three.js)

## Descripcion
Proyecto web 3D que muestra un maniqui animado dentro de un escenario Three.js y una narrativa por secciones sobre distintos estilos de baile.

La animacion cambia automaticamente segun la seccion visible al hacer scroll:
- `Hip Hop`
- `Rumba`
- `Salsa`
- `Twist`

Cuando no hay una seccion de baile activa, el personaje usa la animacion por defecto `Standing Idle.fbx`.

## Funcionalidades implementadas
- Escena 3D con luces, camara y suelo.
- Cambio automatico de animacion por scroll (`IntersectionObserver`).
- Rotacion manual del maniqui con click derecho + arrastre.
- Interaccion especial con click izquierdo sobre el maniqui:
  - reproduce `fall.fbx`
  - despues reproduce `Standing Up.fbx`
  - al terminar, vuelve automaticamente al flujo normal (idle o baile activo).
- El maniqui se mantiene oculto hasta que la animacion `idle` se carga correctamente.

## Estructura del proyecto
- `index.html`: estructura de la web y secciones de contenido.
- `styles.css`: estilos visuales y layout.
- `script.js`: escena Three.js, carga de FBX, logica de animaciones e interaccion.
- `assets/`: modelos y animaciones FBX.

## Archivos necesarios en `assets/`
- `Standing Idle.fbx`
- `Hip Hop Dancing.fbx`
- `Rumba Dancing.fbx`
- `Salsa Dancing.fbx`
- `Twist Dance.fbx`
- `fall.fbx`
- `Standing Up.fbx`

## Como ejecutar
1. Abrir la carpeta del proyecto en VS Code.
2. Abrir `tarea/3Dcanvas/index.html` con **Live Server**.
3. Verificar que la URL sea `http://...` (no `file://`), para evitar errores CORS con modulos ES.

## Controles
- Scroll: cambia de seccion y de baile.
- Click derecho + arrastrar: rota el maniqui.
- Click izquierdo sobre el maniqui: secuencia de caida y levantarse.

## Entrega
Comprimir la carpeta `tarea/3Dcanvas` en `.zip` y subirla como entrega de la tarea.

## Enlace Firebase
URL publica del proyecto en Firebase Hosting:
`https://dcanvas-abd63.web.app/`
