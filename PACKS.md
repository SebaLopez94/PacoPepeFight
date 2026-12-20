# Juegos personalizados

La misma versión web del motor puede abrir juegos de distintos grupos. Cada juego tiene un directorio con `game.json` y los PNG o WebP a los que hace referencia. Para cambiar el reparto, la portada, los textos o los escenarios basta con publicar otra versión de ese directorio.

## Probar la demo

Con Node 24 o superior y las dependencias del proyecto instaladas, ejecuta `npm run demo`. Abre [Liga de Chatarra](http://127.0.0.1:4173/play/?pack=liga) o [el juego original](http://127.0.0.1:4173/). El servidor de desarrollo utiliza salas en memoria y solo escucha en la máquina local. Para probar el online, abre dos ventanas con el mismo juego.

| Comando | Resultado |
| --- | --- |
| `npm run validate:game -- content/liga` | Revisa el manifiesto, las referencias, los formatos, las dimensiones y la transparencia de las poses utilizadas. |
| `npm run build:game -- content/liga` | Genera `PacoPepeFights-liga.html` para jugar sin conexión. El online necesita el servidor. |
| `npm run build` | Genera el original en `dist/index.html` y el jugador común en `dist/play/` sin publicar los directorios de los clientes. |
| `npm run check:packs` | Compila y prueba la demo en Chrome, con un invitado móvil emulado, dos repartos y una respuesta inválida. |
| `npm run balance -- 1 --game=content/liga/game.json` | Simula los enfrentamientos con una semilla y ambos lados. Aumenta el número de semillas para comparar resultados. |

## Crear otro juego

1. Copia [content/liga](content/liga) en una carpeta de trabajo. Cambia `gameId` por un identificador en minúsculas, por ejemplo `los-del-bar`. Personaliza `title`, `accent`, `online` y, si quieres, `logo`, `cover` y `coverWide`. Si omites la portada, el motor usa el primer fondo.
2. Define de 2 a 20 luchadores con identificadores únicos. Si eliminas alguno, borra también sus referencias en `rivals`. Los textos de entrada, provocación, victoria, derrota y ataques son independientes de la mecánica. Elige un valor de `ability` del [catálogo](contracts/kits.json) y, opcionalmente, una definitiva `rush`, `wave` o `barrage`. Los números de daño y tiempos están en el motor.
3. Declara un retrato y una hoja de sprites en `art`. Son tres columnas de celdas transparentes de 224 × 224 píxeles. La primera celda es la 0 y se lee por filas. La última fila referenciada determina la altura del archivo. Cada `layout` puede compartirse. `contactFrame` es el índice dentro de la secuencia del ataque que se mantiene durante la ventana activa. Puedes añadir una segunda paleta, un proyectil y efectos de definitiva.
4. Escoge de uno a cuatro escenarios. Cada clave `image` se usa una sola vez. Puedes sustituir el fondo con `background`, `wide`, `late` y `wideLate`, elegir música y desactivar los adornos originales con `ambient: false`. La demo incluye un objeto animado en `event`.
5. Ejecuta el validador sobre tu carpeta antes de distribuirla. Para una prueba web local copia solo el manifiesto y los gráficos referenciados a `dist/packs/los-del-bar/` y abre [el nuevo juego](http://127.0.0.1:4173/play/?pack=los-del-bar). La ruta local de `liga` lee directamente de `content/liga`.

El [esquema JSON](contracts/game.schema.json) define campos y límites. [src/packs.ts](src/packs.ts) comprueba además las relaciones y crea los perfiles. [src/assets.ts](src/assets.ts) resuelve los archivos y carga las hojas de los luchadores seleccionados. [src/atlas.ts](src/atlas.ts) dibuja sus movimientos. El [reparto original](content/paco/game.json) usa un formato interno con animaciones específicas. Para un cliente nuevo toma como plantilla [el manifiesto de la demo](content/liga/game.json).

## Integración en una VPS

Sirve el mismo `dist/play/` en todos los subdominios y conserva las rutas bajo `/play/`. Al abrir `/play/` sin parámetros, el navegador solicita `/packs/current/game.json` en ese dominio. El backend debe resolver el juego desde el dominio autorizado y servir las imágenes bajo la misma ruta. La variante `?pack=los-del-bar` utiliza `/packs/los-del-bar/`. Un identificador por sí solo no controla el acceso.

Mantén las fotos, los datos de compra y los borradores fuera de la raíz pública. Para juegos privados, comprueba los permisos del grupo en el manifiesto, cada recurso y el acceso a salas. El HTML descargable contiene una copia de los recursos y puede redistribuirse. No incluyas archivos privados en `dist` al desplegar.

Publica juntos el manifiesto y sus gráficos. Incrementa `contentVersion` en cada cambio, incluso si solo cambia una imagen. El navegador añade esa versión a los recursos. Las salas distinguen dominio, juego, motor, balance y versión de contenido. Dos publicaciones distintas con los mismos identificadores y versiones no se distinguen en la negociación. Los participantes deben recargar el juego para usar la nueva versión.

El formulario de compra, el tratamiento de fotos, la generación de gráficos, el almacenamiento privado y el control de acceso corresponden al SaaS. El resultado que debe entregar al motor es el directorio validado.
