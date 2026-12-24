# Juegos personalizados

La misma versión web del motor puede abrir juegos de distintos grupos. Cada juego tiene un directorio con `game.json` y los PNG o WebP a los que hace referencia. Para cambiar el reparto, la portada, los textos o los escenarios basta con publicar otra versión de ese directorio.

## Probar la demo

Con Node 24 o superior y las dependencias del proyecto instaladas, ejecuta `npm run demo`. Abre [Liga de Chatarra](http://127.0.0.1:4173/play/?pack=liga) o [el juego original](http://127.0.0.1:4173/). El servidor de desarrollo utiliza salas en memoria y solo escucha en la máquina local. Para probar el online, abre dos ventanas con el mismo juego.

| Comando | Resultado |
| --- | --- |
| `npm run validate:game -- content/liga` | Revisa el manifiesto, las referencias, los formatos, las dimensiones y la transparencia de las poses utilizadas. |
| `npm run validate:game -- content/paco` | Valida el original y comprueba los retratos y las dos paletas de cada personaje en `assets/`. Usa `npm run check:art` para comprobar las celdas arcade. |
| `npm run build:game -- content/liga` | Valida los archivos y genera `PacoPepeFights-liga.html` para jugar sin conexión. El online necesita el servidor. |
| `npm run build` | Genera el original en `dist/index.html` y el jugador común en `dist/play/` sin publicar los directorios de los clientes. |
| `npm run check:packs` | Compila y prueba la demo en Chrome, con un invitado móvil emulado, dos repartos y una respuesta inválida. |
| `npm run balance -- 1 --game=content/liga/game.json` | Simula los enfrentamientos con una semilla y ambos lados. Aumenta el número de semillas para comparar resultados. |

## Crear otro juego

1. Copia [content/liga](content/liga) en una carpeta de trabajo. Cambia `gameId` por un identificador en minúsculas, por ejemplo `los-del-bar`. Los identificadores `current` y `paco` están reservados. Personaliza `title`, `accent`, `online` y, si quieres, `logo`, `cover` y `coverWide`. Si omites la portada, el motor usa el primer fondo.
2. Define de 2 a 20 luchadores con identificadores únicos. Si eliminas alguno, borra también sus referencias en `dialogue.rivals`. Elige una `combat.ability` del [catálogo](contracts/kits.json). Puedes personalizar la [definitiva](#definitivas) con `combat.ultimate` y `presentation.ultimate`. El motor fija el daño y los tiempos.
   Las habilidades comparten reglas con los luchadores originales, pero no sus chistes. Un luchador con sprites propios muestra destellos y una niebla de su color de acento en lugar de las hojas, el fondo psicodélico, las notas o los avisos de IA.
3. Declara el retrato y la hoja de sprites en `appearance`. El atlas tiene tres columnas de celdas transparentes de 224 × 224 píxeles. La primera celda es la 0 y se lee por filas. La última fila referenciada determina la altura del archivo. Varios luchadores pueden compartir el mismo `appearance.layout`. Puedes añadir una segunda paleta, un proyectil y efectos de definitiva.
4. Escoge de uno a cuatro escenarios. Cada clave `image` se usa una sola vez. Puedes sustituir el fondo con `background`, `wide`, `late` y `wideLate`, elegir música y desactivar los adornos originales con `ambient: false`. La demo incluye un objeto animado en `event`.
5. Ejecuta el validador sobre tu carpeta antes de distribuirla. Para una prueba web local copia solo el manifiesto y los gráficos referenciados a `dist/packs/los-del-bar/` y abre [el nuevo juego](http://127.0.0.1:4173/play/?pack=los-del-bar). La ruta local de `liga` lee directamente de `content/liga`.

## Consultar las opciones de combate

Ejecuta `npm run --silent combat:catalog` con Node 24 o superior para leer en JSON las versiones del contrato, los identificadores de habilidad y las opciones de definitiva. El comando usa el esquema y los kits del motor. No genera archivos ni necesita un servidor.

- Selecciona `combat.ability` por `abilities[].id`. Cada entrada incluye el nombre y la descripción de la pasiva para el editor. Cambiar el texto de `combat.passive` solo cambia la etiqueta.
- Si `special` vale `projectile`, puedes personalizar el dibujo de `appearance.projectile`. Si vale `lunge`, prepara una pose de ataque cuerpo a cuerpo y omite el proyectil.
- Elige `combat.ultimate` de `ultimates` u omite el campo para conservar la definitiva del kit. Las opciones de este catálogo corresponden a la revisión del motor desde la que se ejecuta.

El catálogo sirve para construir un selector. Valida el paquete terminado con `npm run validate:game -- ruta/al/juego`.

## Definitivas

Elige la mecánica con `combat.ultimate`. Si omites la clave, se conserva la del kit. Con `balanceVersion: 1` puedes elegir las tres primeras de la tabla. Los balances 2 y 3 admiten las doce. Las salas online separan las versiones.

Para juegos nuevos utiliza `balanceVersion: 3`. Para actualizar un juego de balance 2, cambia esa clave a 3 y aumenta `contentVersion`. Revisa en el laboratorio los tiempos de `beam`, `orbital`, `execution`, `transformation`, `counter` y `environment`. Las demás mecánicas mantienen sus valores. Si conservas la versión anterior en el manifiesto, el reproductor y el SDK seguirán usando las reglas originales.

| Mecánica | Comportamiento |
| --- | --- |
| `rush` | Avanza mientras encadena golpes. |
| `wave` | Lanza oleadas desde una posición fija. |
| `barrage` | Encadena golpes rápidos de corto alcance. |
| `beam` | Mantiene un haz frontal de largo alcance. |
| `meteor` | Golpea en descenso. Se bloquea de pie. |
| `summon` | Ataca varias veces una zona marcada cerca del suelo. Se puede salir de la marca. |
| `orbital` | Ataca una columna marcada que también alcanza a rivales en el aire. |
| `vortex` | Atrae al rival con los impactos previos al remate. |
| `execution` | Ignora la guardia a corta distancia. Se esquiva saltando. |
| `transformation` | Aumenta el alcance en cada golpe de la secuencia. |
| `counter` | Durante su ventana activa absorbe un ataque y responde si el rival sigue a tiro. Los agarres y las definitivas la superan. |
| `environment` | Barre el suelo hacia delante. Se bloquea agachado. |

Para cambiar solo el aspecto, añade `presentation.ultimate` al luchador. El motor sincroniza la animación con los golpes de la mecánica. Las tres mecánicas clásicas sin escena explícita conservan la pose de contacto anterior. Los efectos de `appearance.effects` siguen disponibles.

- `template` es obligatoria dentro de la escena. Elige uno de los 20 identificadores de `catalog().presentation.templates`.
- `palette` admite `primary` y `secondary` juntos, en formato `#RRGGBB`. Si la omites se usa el acento del personaje y un tono claro.
- `assets` admite un objeto `prop` y un fondo `background` en los paquetes portables. Cada valor es una ruta relativa a un PNG o WebP del paquete y cuenta para los límites de recursos.
- `timeline` sustituye los efectos de la plantilla solo en los eventos que declares. Usa cada evento una vez y de uno a cuatro efectos distintos por evento. El ejemplo de Voltio cambia la carga y el impacto.

Los eventos disponibles son `activation`, `charge`, `attack`, `hit`, `block`, `miss`, `interrupted`, `clash`, `finisher`, `knockout` y `recovery`. Reserva `darken` y `portraitCutIn` para `activation`, `cameraShake` para `hit` o `block`, y `zoom` para `finisher`. Consulta las listas completas en `catalog().presentation.events` y `catalog().presentation.effects`.

En el SDK, `previewPack(data).fighters[i].ultimate` devuelve la plantilla, la paleta, los eventos resueltos, el alcance, el tipo de objetivo y la defensa. `beats` indica cuándo empieza cada ventana de golpe en pasos de simulación. El contacto depende de la posición y las acciones del rival. Para verlo en juego, ejecuta `npm run dev` y abre el [laboratorio](http://127.0.0.1:4173/play/?pack=liga&preview=ultimate).

### Coreografías

En un paquete portable, el editor puede convertir una idea en acciones visuales combinando gráficos del paquete. La biografía se interpreta en el editor. El reproductor recibe los archivos y un manifiesto validado. No descarga recursos externos ni ejecuta código de la escena.

Para probar este ejemplo, sustituye `presentation.ultimate` de un luchador de Liga de Chatarra por el siguiente objeto. Utiliza los dibujos de Titanio. Conserva su `combat.ultimate` para comparar el resultado con los mismos tiempos de combate.

```json
{
  "template": "avalanche",
  "assets": {
    "objects": {
      "skier": "skier.webp",
      "ball": "snowball.webp",
      "snow": "flake.webp"
    }
  },
  "choreography": {
    "charge": [
      { "action": "attach", "asset": "ball", "duration": 12, "x": 50, "size": 20, "scale": 220 }
    ],
    "hit": [
      { "action": "explode", "asset": "snow", "duration": 16, "count": 9, "spread": 87 }
    ],
    "finale": [
      { "action": "rain", "asset": "snow", "layer": "back", "duration": 48, "count": 12 },
      { "action": "transform", "asset": "skier", "duration": 48 },
      {
        "action": "spawn", "asset": "ball", "duration": 16, "x": -90,
        "move": { "x": 158, "y": 15, "arc": 34 }, "rotate": 260, "scale": 190
      },
      { "action": "camera", "at": 3, "duration": 28, "zoom": 112 }
    ]
  }
}
```

Cada acción empieza en `at` (por defecto 0) y dura `duration` pasos de simulación a 60 Hz. La fase corta las acciones que sigan activas cuando termina. El orden del array determina el orden de dibujo dentro de cada capa. Usa `layer: "back"` para el fondo o `"front"` para el primer plano, que es el valor predeterminado. La transformación ocupa el lugar del luchador y la cámara afecta al encuadre del remate.

| Acción | Parámetros y efecto |
| --- | --- |
| `spawn` | Dibuja un objeto desde el origen de la fase. |
| `attach` | Sigue el centro del luchador o del rival según `target` (`caster` o `rival`). |
| `rain` | Distribuye una lluvia vertical de objetos. `spread` fija el ancho. |
| `explode` | Lanza objetos radialmente. `spread` fija el radio. |
| `transform` | Sustituye el dibujo del atacante durante `charge`, `attack` o `finale`. Solo una por fase. |
| `camera` | Sustituye el zoom del remate por una aproximación y vuelta. Usa `zoom` entre 101 y 125, una duración mínima de 3 y, opcionalmente, `x` e `y` para el foco. Solo una en `finale`. |

Salvo la cámara, cada acción requiere un `asset` de `assets.objects`. La escena se dibuja en unidades de 640 × 360. Los desplazamientos `x` e `y` positivos van hacia delante y hacia abajo respectivamente. `size` fija la dimensión más larga del gráfico. Combina `move` (desplazamiento total y altura opcional del arco), `rotate` (giro total en grados) y `scale` (porcentaje final, 100 conserva el tamaño). El movimiento reducido desactiva esos desplazamientos, el giro y el zoom, y limita la cantidad de partículas.

| Fases | Origen y momento |
| --- | --- |
| `activation`, `clash` | Centro de la presentación y zona del choque de cada jugador. |
| `charge`, `attack`, `miss`, `recovery` | Centro del atacante o de la zona activa. Un fallo sin contactos usa `miss` durante la recuperación. |
| `hit`, `block`, `interrupted` | Punto del contacto confirmado. Cada evento dispone de 16 pasos. |
| `finale`, `knockout` | Centro de la cinemática. El impacto del remate ocurre en el paso 15 de `finale`. La capa adicional `knockout` empieza en el paso 33 si hay KO. |

Se admiten hasta 8 objetos con nombre por escena, 8 acciones y 32 dibujos por fase. Cada lluvia o explosión admite de 1 a 16 copias con `count` (8 por defecto). Declara solo los objetos que uses. Las rutas siguen los límites de recursos del paquete.

Consulta `catalog().presentation.choreography` para construir el selector y `previewPack(data).fighters[i].ultimate` para recuperar las acciones y rutas originales. Valida con `npm run validate:game -- content/liga`. Con `npm run dev`, abre [Titanio](http://127.0.0.1:4173/play/?pack=liga&preview=ultimate&fighter=bot-14) o sustituye `fighter` por el identificador de tu luchador.

## Formato de un luchador

El [original](content/paco/game.json) y la [demo](content/liga/game.json) comparten el [esquema JSON v2](contracts/game.schema.json). Ambos usan `schemaVersion: 2` y `engineVersion: "1"`. El original conserva `balanceVersion: 1` y la demo usa `balanceVersion: 3`. Cada juego tiene su propia `contentVersion`. El motor solo acepta el esquema v2.

Este objeto puede sustituir al primer elemento de `fighters` en la demo. Usa la animación compartida `metal` y un diálogo con `bot-2`.

```json
{
  "id": "bot-1",
  "identity": {
    "name": "Voltio",
    "title": "Serie 01 · Cortocircuito"
  },
  "appearance": {
    "portrait": "bot-1-face.webp",
    "atlas": "bot-1.webp",
    "layout": "metal",
    "accent": "#ff5244"
  },
  "presentation": {
    "ultimate": {
      "template": "shockCircuit",
      "palette": { "primary": "#ff5244", "secondary": "#fff5ab" },
      "timeline": [
        { "on": "charge", "effects": ["electricAura", "gears"] },
        { "on": "hit", "effects": ["electricBurst", "sparks"] }
      ]
    }
  },
  "combat": {
    "ability": "rage",
    "ultimate": "rush",
    "combo": "Serie 1"
  },
  "dialogue": {
    "intro": "Soy Voltio. ¿Has traído la garantía?",
    "victory": "Al desguace con ese cacharro.",
    "defeat": "Era el cable. Seguro.",
    "taunts": ["Te falta un tornillo.", "¿Te has quedado sin pilas?"],
    "rivals": {
      "bot-2": {
        "opening": "¿Otra vez tú, Tuerca?",
        "reply": "Te voy a dejar para piezas."
      }
    }
  },
  "attackNames": {
    "special": "Descarga 1",
    "ultimate": "Cortocircuito"
  }
}
```

Si omites `identity.shortName`, el selector utiliza los diez primeros caracteres del nombre. En los diálogos, el luchador dice `opening` y el rival contesta con `reply`. El campo `combat.ultimate` selecciona la mecánica y `attackNames.ultimate` indica el nombre que verá el jugador.

### Cambios desde v1

| Claves anteriores | Claves de v2 |
|---|---|
| `name`, `short`, `title` | `identity.name`, `identity.shortName`, `identity.title` |
| `art`, `layout`, `effects` | `appearance` reúne archivos, `layout` y `effects` |
| `ability`, `ultimate`, `passive`, `combo`, `payoff`, `block` | Se agrupan bajo `combat` |
| `intro`, `win`, `lose`, `taunts` | `dialogue.intro`, `dialogue.victory`, `dialogue.defeat`, `dialogue.taunts` |
| `rivals[id]` con dos frases | `dialogue.rivals[id]` con `opening` y `reply` |
| `attacks` | `attackNames`, con `special` y `ultimate` obligatorios |
| `slipper`, `ram`, `upper`, `super` | `special`, `dashAttack`, `uppercut`, `ultimate` en los nombres y los clips de `layouts` |

En `"jab": { "frames": [11, 12, 11], "contactFrame": 1 }`, el índice 1 mantiene la celda 12 durante la ventana activa. Sin `contactFrame`, el motor utiliza el índice central redondeado hacia abajo. Solo el original puede usar `arcadeRows`, que delega las animaciones en el motor.

[src/packs/pack-schema.ts](src/packs/pack-schema.ts) comprueba los campos y las referencias. [src/packs/profiles.ts](src/packs/profiles.ts) aplica los valores predeterminados y traduce las claves públicas a las acciones internas. [src/packs/packs.ts](src/packs/packs.ts) selecciona los recursos compartidos. [src/packs/assets.ts](src/packs/assets.ts) carga las hojas de los luchadores seleccionados y [src/animation/atlas.ts](src/animation/atlas.ts) dibuja los movimientos personalizados.

## Límites y comprobaciones

El [archivo de límites](contracts/limits.json) define los presupuestos. Tanto `validate:game` como `build:game` necesitan Sharp, incluido entre las dependencias de desarrollo. Admiten hasta 512 000 bytes de manifiesto, 8 MiB y 18 megapíxeles por imagen, 64 MiB de gráficos en conjunto y 32 megapíxeles de gráficos personalizados de precarga. Los atlas se decodifican bajo demanda en el navegador. El validador de publicación comprueba todos los gráficos antes de generar la copia local. Si hay un error, un HTML anterior puede seguir en disco. Publica solo si el proceso termina correctamente.

Usa `npm test` para las reglas y `npm run check:packs` para Chrome. Esta última prueba incluye dos tamaños de reparto, el modo de movimiento reducido, el foco por teclado, el invitado móvil y los ataques definitivos de los 20 robots en el archivo exportado. Para comprobar la versión original ejecuta también `npm run smoke`, `npm run check:online` y `npm run check:mobile` después del build. `npm run bench` mide trabajo de renderizado de una secuencia y no mide los FPS reales en un móvil.

## Entrada para otras aplicaciones

Una web que crea o sirve juegos solo necesita [sdk/index.ts](sdk/index.ts). Los archivos de `src/` son internos y pueden cambiar de carpeta o de forma. Con Node 24 se importa directamente, sin compilar.

| Función | Uso |
| --- | --- |
| `contract` | Versión del motor (`release`) y versiones del esquema, del motor compatible y del balance. |
| `catalog()` | Habilidades y definitivas admitidas, igual que `npm run combat:catalog`. |
| `checkPack(datos)` | Comprueba un manifiesto. Lanza un error con la ruta del campo incorrecto. |
| `previewPack(datos)` | Nombres, combo, celdas por paso y alcance de cada golpe, para enseñar los movimientos sin abrir el juego. |
| `simulateFight(datos, { pair, seed })` | Enfrenta a dos luchadores controlados por la CPU y devuelve el resultado. La misma semilla repite el combate. |
| `samplePack()` y `limits` | Copia de la demo y límites de tamaño. |
| `hostPage(html, { base, seat })` | Prepara `dist/play/index.html` para servirlo bajo otra ruta. |

`checkFolder(ruta)`, en [sdk/files.mjs](sdk/files.mjs), revisa también los gráficos y necesita Sharp.

Con `base: '/prueba/abc'` el reproductor pide el juego, los gráficos compartidos, las salas y el relay bajo esa ruta. Con `seat: true` la invitación añade `?seat=` con el código de la sala, para que el servidor reconozca al invitado antes de entregarle el juego. Sin opciones se usa la raíz del dominio.

### Versiones

`version` de `package.json` identifica el motor y [CHANGELOG.md](CHANGELOG.md) explica qué cambia para los juegos personalizados. `dist/play/release.json` publica los mismos datos. Una web puede conservar el `dist/play/` de cada versión y servir cada juego con la suya.

Los juegos de [tests/fixtures/packs](tests/fixtures/packs) representan los que ya están publicados. Si un cambio los rompe, la prueba falla antes de integrarlo. Añade otro cuando el formato gane una opción y no modifiques los existentes para que pase una prueba.

## Integración en una VPS

Sirve el mismo `dist/play/` en todos los subdominios y conserva las rutas bajo `/play/`. Al abrir `/play/` sin parámetros, el navegador solicita `/packs/current/game.json` en ese dominio. El backend debe resolver el juego desde el dominio autorizado y servir las imágenes bajo la misma ruta. La variante `?pack=los-del-bar` utiliza `/packs/los-del-bar/`. Un identificador por sí solo no controla el acceso.

Añade `#pelea` al enlace, como en `/play/?pack=liga#pelea`, para abrir el juego en la presentación de los dos primeros luchadores del manifiesto. El primero lo controla quien abre el enlace y el segundo la CPU. El combate empieza solo a los tres segundos y el juego retira `#pelea` de la dirección, así que al recargar aparece el menú principal. Una invitación `#sala=` válida tiene prioridad si el juego admite online.

Mantén las fotos, los datos de compra y los borradores fuera de la raíz pública. Para juegos privados, comprueba los permisos del grupo en el manifiesto, cada recurso y el acceso a salas. El HTML descargable contiene una copia de los recursos y puede redistribuirse. No incluyas archivos privados en `dist` al desplegar.

Publica juntos el manifiesto y sus gráficos. Incrementa `contentVersion` en cada cambio, incluso si solo cambia una imagen. El navegador añade esa versión a los recursos. Las salas distinguen dominio, juego, motor, balance y versión de contenido. En la versión web personalizada los dos navegadores también comparan una huella SHA-256 del manifiesto serializado. Publica el mismo JSON para todos, incluido el orden de las propiedades. La huella no incluye los bytes de las imágenes ni autentica a los jugadores. El multijugador personalizado requiere un contexto seguro con Web Crypto, como HTTPS o el servidor local de pruebas. Los participantes deben recargar el juego para usar la nueva versión.

El formulario de compra, el tratamiento de fotos, la generación de gráficos, el almacenamiento privado y el control de acceso corresponden al SaaS. El resultado que debe entregar al motor es el directorio validado.
