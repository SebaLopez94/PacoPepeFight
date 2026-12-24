# Versiones del motor

Cada versión indica qué cambia para los juegos personalizados y para la web que los sirve. Un juego publicado puede seguir usando la versión con la que se creó.

## 0.24.0

- Los luchadores portables admiten objetos con nombre en `presentation.ultimate.assets.objects` y acciones por fase en `presentation.ultimate.choreography`. El balance se mantiene.
- El SDK publica las acciones y fases en `catalog().presentation.choreography`. `previewPack` incluye los recursos y las acciones del manifiesto cuando existen.
- Liga de Chatarra incorpora «Alud de chatarra». El parámetro `fighter` del laboratorio abre un luchador por su identificador.

## 0.23.1

- El balance 3 ajusta seis definitivas. Reduce la preparación de `beam`, `orbital`, `execution` y `environment`. Aumenta el alcance de `execution` y reduce su daño. Acorta la ventana de `counter` y reduce el daño de `counter` y `transformation`.
- El catálogo y Liga de Chatarra usan el balance 3. Los manifiestos de balance 1 y 2 conservan sus movimientos. El laboratorio y el SDK respetan la versión del paquete.
- `npm run balance:ultimates` compara las mecánicas con los mismos kits, estilos, semillas y posiciones.

## 0.23.0

- El catálogo añade nueve mecánicas con balance 2. El reproductor sigue aceptando el balance 1 con sus tres opciones y las definitivas de kit originales.
- El campo opcional `presentation.ultimate` permite combinar plantillas, efectos por evento y gráficos propios. La animación por golpe se activa con una escena explícita o una mecánica nueva.
- `catalog().presentation` enumera las opciones y `previewPack().fighters[i].ultimate` expone la paleta, los eventos y los tiempos de golpe. Se mantienen los nombres de las funciones del SDK.
- El reproductor incorpora una vista de ensayo con `?preview=ultimate`. Se puede usar con el HTML autónomo y con los juegos alojados.

## 0.22.0

- Entrada pública en `sdk/` para comprobar un paquete, previsualizar los golpes, simular un combate y consultar el catálogo. Los archivos de `src/` pueden moverse sin afectar a quien la use.
- El reproductor acepta una ruta base y la plaza del invitado mediante `hostPage`. Sin opciones funciona igual que antes.
- Los repartos personalizados de 2 a 4 luchadores usan todo el ancho del selector.
- `dist/play/release.json` indica la versión del motor y las del contrato.
- El formato de los paquetes no cambia.
