# Paco Pepe Fights

**Juego de lucha 2D para navegador, con piques de bar y combates en la costa de Huelva.** Paco Pepe dispara tostadas con manteca, Pilar te planta un 4,9 y Emilio entra en la pista con una excavadora a 180 BPM.

![Paco Pepe con su invento frente a la Giralda al atardecer](assets/cover.webp)

[Cómo jugar](#cómo-jugar) · [Controles](#controles) · [Luchadores](#luchadores) · [Desarrollo](#desarrollo) · [Despliegue en Vercel](#despliegue-en-vercel)

## Juegos personalizados

Con `npm run demo` puedes probar [Liga de Chatarra](http://127.0.0.1:4173/play/?pack=liga), con 20 luchadores y dos escenarios. La [guía de juegos personalizados](PACKS.md) explica cómo preparar y validar otro reparto para web o para un HTML descargable.

## Cómo jugar

En **móvil o tableta**, abre la versión web. Los controles táctiles aparecen al empezar el combate. En horizontal quedan a los lados y en vertical se colocan debajo del escenario.

- Desliza el pulgar izquierdo por la cruceta para andar, saltar o agacharte. Puedes saltar en diagonal, tocar dos veces para correr y mantener atrás para bloquear.
- Con el pulgar derecho pulsa **PUÑO** o **PIE**, o sus variantes **+** para golpes fuertes. **ESP** lanza el especial, hacia el rival + **ESP** hace una embestida y abajo + **ESP** hace un gancho. **FIN** se ilumina con la energía al 100 %.
- Para jugar cada uno desde su móvil, entra en **Jugar online** y comparte el enlace de la sala. En **Dos jugadores** en un mismo dispositivo, J1 usa la pantalla y J2 necesita un mando o el teclado.

Para comprobar la versión móvil en desarrollo, ejecuta `npm run build` y `npm run check:mobile`. La prueba usa Chrome con emulación táctil y un servidor local.

Si ya tienes **PacoPepeFights.html**, ábrelo con Chrome o Edge de escritorio. El archivo incluye el juego, los gráficos y el sonido. Una vez descargado, funciona sin conexión.

Si acabas de clonar el repositorio, instala [Node.js](https://nodejs.org/) 24 o superior. Desde la raíz del proyecto, compila el juego con este comando.

```sh
npm run build
```

Abre el archivo **PacoPepeFights.html** que se genera en la raíz. Para compilar basta con Node.js y los recursos incluidos en el repositorio.

1. Pulsa **Intro** y elige **Dos jugadores**, **Contra CPU**, **Entrenamiento** o **Jugar online**.
2. Elige luchador con el ratón, el teclado o un mando. En los modos individuales, pulsa **C** para cambiar de rival.
3. Elige el **Bar Paco Pepe**, la **Playa de Islantilla**, **Las Colombinas de Huelva** o la **Rave de Malpica**. Pulsa **Intro** para confirmar y otra vez si quieres saltarte la presentación.

En **Dos jugadores** compartís el mismo equipo. Podéis usar un teclado, combinar teclado y mando o conectar dos mandos.

### Salas privadas 1 contra 1

1. En la web, abre **Jugar → Jugar online → Crear sala**. Pulsa **Copiar enlace** o comparte el código de ocho caracteres. La invitación dura cinco minutos y se cierra cuando se conecta el segundo jugador.
2. Tu colega abre el enlace y pulsa **Unirse a sala**. También puede escribir el código a mano. Comparte la invitación solo con quien vaya a jugar.
3. Cada jugador elige su retrato con el ratón o con ← y →. El anfitrión elige el escenario con ↑ y ↓. La duración y las victorias necesarias se toman de sus ajustes. Pulsad **Estoy listo** cuando hayáis terminado de elegir.
4. En ambos equipos se usan las teclas de **J1** o el primer mando. El anfitrión es el luchador rojo y el invitado el azul. Dos pulsaciones de **Esc** seguidas abandonan el combate. El juego online sigue activo al cambiar de ventana.
5. Para repetir, ambos debéis aceptar la **Revancha**. **Volver a la sala** permite cambiar luchadores y escenario. Si alguien sale o recarga la página, cread una sala nueva.

Los dos jugadores se conectan por WebSocket al mismo proyecto de Vercel. El servidor ve las direcciones IP y los comandos del juego. Los navegadores no se intercambian direcciones IP. El enlace da acceso a la primera persona que se una, así que compártelo en privado.

Si aparece **RECONECTANDO**, deja abierta la pestaña. El juego intenta recuperar la sesión automáticamente durante unos 17 segundos. Al recargar se pierde el estado del combate. Si falla la recuperación, cread otra sala.

## Controles

| Acción | J1 | J2 |
|---|---|---|
| Moverse, saltar y agacharse | WASD | Flechas |
| Puñetazo rápido / fuerte | F / G | J / K |
| Patada rápida / fuerte | V / B | N / M |
| Agarre a corta distancia | F + V | J + N |
| Especial sin dirección | R | U |
| Embestida | Avance + R | Avance + U |
| Gancho | Abajo + R | Abajo + U |
| Definitivo | T | I |
| Provocar | Q | O |
| Pausa | Esc | Esc |

Mantén la dirección contraria al rival para **bloquear**. Acércate y usa el **agarre** para romper su guardia. Pulsa dos veces una dirección lateral para correr. Puedes reasignar las teclas en **Ajustes**.

### Técnicas de combate

Abre **Cómo jugar → Técnicas de combate** para consultar las teclas actuales o los botones de los mandos conectados. La tabla usa las teclas iniciales.

| Técnica | J1 | J2 | Cuándo usarla |
|---|---|---|---|
| Combo aéreo | S + R → F → G | ↓ + U → J → K | Pulsa el puño rápido al acertar el gancho y el fuerte al conectar en el aire. El límite es de dos golpes extra. |
| Rebote | B → F | M → J | Acorrala al rival con una patada fuerte de pie o una embestida. Conecta un golpe normal cuando rebote y antes de que caiga. |
| Cancelación | Q | O | Durante el proyectil, la embestida o el gancho, gasta 25 de energía para volver a actuar. Se mantienen los proyectiles ya lanzados. |
| Contra perfecta | Golpe normal | Golpe normal | Interrumpe un ataque normal en los tres últimos fotogramas de preparación. El juego sigue leyendo el mando durante la cámara lenta. |
| Rompecombos | G + B | K + M | Desde el segundo impacto recibido, pulsa ambos botones durante el aturdimiento para separar a los luchadores por 50 de energía. |
| Recuperación | A / D | ← / → | Al aterrizar tras el derribo, mantén la dirección hacia la que quieras salir o suelta ambas para levantarte en el sitio. |
| Carga | Mantén G o B | Mantén K o M | De pie, suelta cuando el aro se vuelva dorado para infligir un 35 % más. El golpe sale automáticamente al completar la carga. |

El desgaste aumenta al llegar al 75 %, 50 % y 25 % de vida. La respiración se acelera al bajar del 34 %. Los golpes fuertes pueden soltar objetos personales. La iluminación y las sombras siguen al escenario y a los luchadores. En los diez últimos segundos de una ronda cronometrada la cámara se acerca si caben ambos personajes.

**Tu primer combo con Paco Pepe**

Entra en Entrenamiento, acércate al rival y pulsa **F → G → R**. Enlaza cada golpe al conectar el anterior. La barra señala en amarillo el siguiente botón. Si aciertas, la manteca de la tostada frena al rival cuando intenta retroceder.

<details>
<summary><strong>Mandos de PlayStation y Xbox y selección de luchador</strong></summary>

Conecta uno o dos mandos y pulsa un botón en cada uno con el juego en primer plano. La pantalla **Ajustes → Mandos de PlayStation y Xbox** muestra las asignaciones. Si no se oye la música al comenzar con mando, haz clic en la página o pulsa una tecla para activar el audio.

- Puedes compartir teclado, mezclar teclado y mando o jugar con dos mandos. El teclado sigue activo para ambos lados.
- Pasa el ratón por un retrato para ver al luchador, su apodo y su pasiva. Haz clic para elegir. En local, el ratón pasa al segundo jugador disponible. Pulsa **Cambiar** para corregir una elección. Los huecos reservados no cambian la vista previa al pasar el ratón. Si vuelves desde el escenario, conservas la pareja y puedes editarla.
- En la selección usa la cruceta o el stick izquierdo. Con teclado, mueve J1 con WASD y J2 con las flechas. F y J eligen por separado. Intro o el botón Confirmar validan ambas elecciones. Las casillas con interrogación están reservadas.
- L1 / LB cambia los mandos de lado durante la selección local. En combate sirve para provocar. Si se desconecta un mando en combate, la partida se pausa.
- En los menús, × / A confirma y ○ / B vuelve atrás. En la selección, Options / Menú confirma ambas elecciones.

| Combate | PlayStation | Xbox |
|---|---|---|
| Movimiento | Cruceta o stick izquierdo | Cruceta o stick izquierdo |
| Puñetazos | □ / △ | X / Y |
| Patadas | × / ○ | A / B |
| Agarre | L2 | LT |
| Especial | R1 | RB |
| Definitivo | R2 | RT |
| Provocar | L1 | LB |
| Pausa | Options | Menú |

Los mandos usan la Gamepad API del navegador. Se ha probado la entrada con dispositivos simulados. La detección física depende del sistema operativo, el mando y el navegador. Si un dispositivo no responde, comprueba que el sistema lo reconoce, activa la ventana del juego y pulsa un botón del mando.

</details>

## Luchadores

En combate, pulsa **Esc → Cómo jugar** para consultar las técnicas y los combos de ambos luchadores. En Entrenamiento tienes energía ilimitada para probar los definitivos.

| Luchador | Especial · R | Embestida · avance + R | Gancho · abajo + R | Definitivo · T |
|---|---|---|---|---|
| Churumbel | ¡BOOOOOM! | ¡Requetona! | ¡Arriba las caras! | ¡BOOOOOM! A dos manos |
| AJ | ¡Acércate, que es alergia! | 20.000 pasos hasta la farmacia | ¡Me ha subido a 37! | Solo de baja médica |
| Coca | ¡Es orégano, agente! | ¡La nevera, que sube la marea! | ¡Nivel 60 sin salir del agua! | ¡María, llévame a Marte! |
| Seba | Vinilo original | La caja de importación | V60 sin declarar | Diez oyentes al mes |
| Pilar | ¡Sacad medio folio! | ¡Parte directo a iSéneca! | ¡Levanta la mano! | Go, went… ¡a septiembre! |
| Juan de la Palmilla | La larga | Con carrerilla | Por debajo de la barbilla | ¡No hay juego pa nadie, compi! |
| Lázaro | ¡Dron sin licencia! | ¡Portatilazo en turista! | ¡Despegue de mandíbula! | Bangkok de despedida |
| Fede | ¡Tomá mate! | ¡Sale el asadito! | ¡Al Obelisco! | Te la hago corta |
| Paco Pepe | Tostá a domicilio | Aspiradora sin frenos | Paraguas de interior | El apagaluces |
| Emilio El Palini | La última calá | ¡Que va la pala! | Cucharón pa arriba | ¡Máquina a 180 BPM! |

<details>
<summary><strong>Pasivas y trucos de cada luchador</strong></summary>

### Fede · El 10 del chamuyo

Con **R** lanza un mate que se esquiva agachándose. Al acertar, frena el avance del rival durante 3,5 segundos o 5 si completa **F → F → R**. Avanza y pulsa **R** para entrar con la parrilla. Con **T** manda un audio de cuatro golpes y remata con la bandera argentina.

**Puro chamuyo** suma 18 de energía si termina de provocar con **Q** cerca del rival. Un golpe a tiempo le corta el discurso.

### Paco Pepe · El inventor de Sevilla

Empieza con F, sigue con G y pulsa R al conectar la segunda ventosa. La tostadora dispara una rebanada que se puede esquivar agachándose. Al acertar, deja manteca en los zapatos del rival durante 3,5 segundos o 5 si completas el combo.

**Patente pendiente** suma 15 de energía al acertar con tres aparatos distintos. La ventosa (F, G o F + V) cuenta una vez y el zapato con guante (V o B) también. Completa el trío con la tostadora, el robot aspirador o el paraguas. El contador vuelve a cero al cobrar la patente.

Pulsa Q para presentar el abanico para ventiladores. Con energía llena, pulsa T a corta distancia para probar el apagaluces. El muelle da cuatro golpes y la bombilla sigue encendida.

### Emilio El Palini · De la obra a la cabina

Con R suelta un aro de humo que se puede esquivar agachándose. Avance + R embiste con la excavadora. Abajo + R levanta el cucharón y F + V recoge al rival a corta distancia. **Horas extra** da 8 puntos de energía adicionales por cada acierto con estas tres maniobras.

Con la barra llena, pulsa T a media distancia. Emilio pincha cuatro bombos a 180 BPM si encadena todos los impactos. El último activa la cinemática de la pala gigante. Prueba Q contra Lázaro, AJ o Pilar.

### Juan de la Palmilla · Hasta aquí, compi

Juan espera encorvado y con los brazos cruzados. Mientras está tranquilo, Q solo provoca una mirada y tampoco contesta a las pullas. Cada golpe que recibe sin bloquear le quita un punto de paciencia. Al tercero, o al activar el definitivo, asoma la punta de la lengua y sus guantazos hacen un 15 % más de daño durante 7 segundos.

F y G dan guantazos, V y B dan un revés y un manotazo fuerte. También agachado y en el aire usa solo las manos. F + V rompe la guardia a corta distancia. R da un paso largo y alcanza con la palma, sin lanzar proyectiles. Si está cabreado, prueba F + V o completa F → V → B para ver su protesta por la comida. En entrenamiento, acércate y pulsa T para ver el remate de cuatro guantazos.

### Lázaro · El nómada de dos metros

La pasiva **Culo inquieto** alarga su salto hacia delante. Salta cerca del rival y aterriza al otro lado sin recibir un golpe para sumar 15 de energía. El contador de cruces se reinicia cada ronda. Sus piernas le dan más alcance, aunque de pie es más fácil alcanzarlo en el aire.

Pulsa **R** para lanzar el dron recto a media altura. **Atrás + R** lo hace bajar hasta los tobillos en 0,3 s. Es más lento y alcanza al rival agachado. Salta o bloquea para evitarlo. Con **avance + R** embiste con el portátil, con **abajo + R** despega con el gancho y con **Q** posa para el selfie.

Con la barra llena pulsa **T** a media distancia. Dos pasadas de dron dan paso a Mali y Dao, que se turnan para patear y cierran el quinto golpe juntas en el cabaré de Bangkok. Si hay K.O., Lázaro elige la tarifa de repatriación más barata.

### Churumbel · El gitano de Málaga

Pulsa R (J1) o U (J2) sin dirección para que Churumbel levante el índice, apunte y lance un «¡BOOOOOM!» a media altura. Con la barra llena, acércate y pulsa T o I para la ráfaga de cuatro impactos. El último lo hace con las dos manos. Su grito se sintetiza en el navegador. El agarre «¡Te parto como una gamba!» deja al rival mareado.

### AJ · Andrés, el remoto

Con R se mete en la cama, coge aire y dispara un pañuelo. El estornudo sale tras 22 pasos de simulación. El gancho le sube la temperatura a 37,1 °C. Su solo de guitarra encadena cinco golpes a media distancia.

Al caminar o embestir suma pasos. Al llegar a 20.000 recibe 25 de energía una vez y un 25 % de velocidad hasta el final de la ronda. Caminar contra la pared no cuenta.

### Coca · El dominguero

El humo lleva una hoja de marihuana. Avance + R lanza una carga con la nevera y el definitivo encadena cuatro oleadas de humo multicolor antes de que aparezca una hoja gigante. Tras un segundo sin moverse, se sienta en la silla y gana 10 de energía por segundo. Su segunda paleta usa un bañador coral.

### Seba · El purista de Shimokitazawa

Con **R** lanza un vinilo negro a velocidad constante. Con **atrás + R** lanza una edición ámbar que avanza despacio los primeros 18 pasos de simulación (0,3 s) y luego acelera. Los dos discos hacen el mismo daño y se pueden esquivar agachándose.

Con **avance + R** embiste con la caja de discos. Con **abajo + R** prepara un V60 y conecta un gancho. Con **Q** cata el café con el meñique levantado. Su definitivo enlaza cinco golpes al ritmo del bajo. Cuando llega el oyente número once, el grupo ya es demasiado comercial para Seba.

Cada impacto anterior del combo multiplica el daño del siguiente por 1,05, con un máximo de cinco acumulaciones. Los bloqueos no suman interés. La bonificación termina al salir el rival del aturdimiento.

### Pilar · Miss Pilar

El examen vuela como un avión de papel. Avance + R saca la tablet rosa y un 4,9 en rojo. Con la barra llena, Pilar encadena GO, WENT, GONE y ¡SIN RECREO! Cada tercer bloqueo suma 20 de energía y hace sonar el timbre.

</details>

<details>
<summary><strong>Combos, estados, definitivos y piques</strong></summary>

### Combos, estados y entradas

El bloqueo corta el enlace normal incluso si pulsas durante la pausa del impacto. Puedes cancelar un especial bloqueado por 25 de energía. Los golpes adicionales tras un gancho o un rebote hacen un 22 % menos de daño tras aplicar la reducción habitual del combo. El golpe que lanza al rival conserva su potencia.

Al encadenar la definitiva, cada golpe previo reduce su potencia un 12 % multiplicativo, con un mínimo del 70 %. El factor se fija al primer impacto. Los golpes de la propia definitiva no aumentan esa penalización. Si la usas por separado conserva el daño completo.

En Dos jugadores y Contra CPU los luchadores entran juntos al comienzo de cada ronda. Entrenamiento empieza directamente. En este modo, la franja junto a la barra de energía indica el siguiente golpe en amarillo. En pausa, Cómo jugar muestra la secuencia del personaje con las teclas o el mando de cada lado.

Empieza cerca del rival y pulsa el siguiente botón al conectar cada golpe. El signo + indica dos botones a la vez. Un bloqueo corta la secuencia. Completarla aumenta un 22 % el daño de su último impacto y activa el estado durante 5 segundos. El movimiento indicado en la cuarta columna también lo aplica por sí solo durante 3,5 segundos. La última descarga de un definitivo conectado aplica el efecto largo si el rival sigue en pie. El medidor de estado muestra el tiempo restante.

| Luchador | Combo | J1 por defecto | Activación directa y efecto |
|---|---|---|---|
| Churumbel | Gamba partida | F → G → F+V | El agarre hace que el rival camine a trompicones. |
| AJ | Paciente cero | V → F → R | El pañuelo provoca estornudos que frenan el avance. Se acumulan hasta tres contagios. |
| Coca | Pásalo, que se apaga | F → V → R | El humo ondula el escenario y crea una nube que ralentiza al rival dentro de ella. Salta para salir. |
| Seba | Doble extracción | F → F → V → G | El gancho retiene el 30 % de la energía nueva. Entrenamiento siempre rellena la barra. |
| Pilar | Jefatura de estudios | F → G → B | La embestida confisca el puño fuerte. Pilar también puede responder con un puño rápido acelerado tras bloquear. |
| Juan de la Palmilla | Ni una papa más | F → V → B | La larga corta la ganancia de energía del rival. |
| Fede | Ronda de mate | F → F → R | El mate caliente reduce un 25 % la velocidad de avance. |
| Paco Pepe | Desayuno completo | F → G → R | La manteca de la tostá reduce un 30 % la velocidad de retroceso. |
| Emilio El Palini | Licencia de derribo | F → G → avance+R | La pala deja escombros y reduce la altura del salto rival un 25 %. |
| Lázaro | Escala en Bangkok | V → G → avance+R | El dron satura al rival con avisos de IA y desactiva la carrera de doble toque. |

En Ajustes puedes desactivar Sacudida de cámara para quitar la ondulación y reducir el movimiento del túnel de Coca. La distorsión deja intactos a los luchadores y las barras.

### Definitivos y KO

En Entrenamiento, acércate al rival y pulsa **T** (J1), **I** (J2) o **R2 / RT**. El retrato aparece al gastar la barra. El remate se activa al conectar el último golpe de la serie o al ganar la ronda con cualquiera de sus impactos. Durante la escena se detiene el reloj. Si el rival bloquea, esquiva o interrumpe el ataque, conserva la posibilidad de contraatacar.

Para ver el desenlace exclusivo, juega contra la CPU o en Dos jugadores y acaba la ronda con el definitivo. En Entrenamiento el rival se recupera. Churumbel apunta con las dos manos y grita «¡BOOOOOM!», AJ termina el solo con un estornudo, Coca abre un túnel psicodélico, Seba manda al rival contra un vinilo gigante, Pilar estampa el 4,9, Lázaro se trae al rival en urna y Juan se queda con la última croqueta. El Palini remata la sesión con el cucharón de la excavadora.

Los golpes fuertes dejan una estela. La fuerza del impacto determina el sonido, el retroceso visual y la vibración. Puedes desactivar los destellos y la vibración en Ajustes. F2 oculta los planos cinematográficos mientras inspeccionas las colisiones.

### Piques entre amigos

Pulsa **Q** (J1), **O** (J2) o **L1 / LB** en combate. La primera provocación puede iniciar un diálogo específico de la pareja. Prueba a cambiar quién empieza. Juan solo participa cuando se cabrea.

La respuesta aparece automáticamente tras 1,35 segundos de combate y deja al rival libre para seguir jugando. En local, el otro jugador puede adelantarse pulsando su botón de provocar. Después, cada luchador alterna seis pullas propias antes de volver al diálogo. El ciclo continúa de una ronda a otra.

</details>

<details>
<summary><strong>Escenarios y opciones de partida</strong></summary>

Islantilla está seleccionada al abrir el juego. Cambia de escenario con las flechas o la cruceta y confirma con Intro, × o A. Con ratón, pasa por encima para cambiar de vista previa y pulsa sobre la foto para entrar. La revancha y el reinicio mantienen el escenario. Para ocultar los fuegos, desactiva «Destellos» en Ajustes.

El juego aprovecha automáticamente la anchura adicional hasta 32:9. La zona de combate, el marcador y los menús siguen centrados. Cada mapa alterna tres bromas visuales sin diálogos ni carteles añadidos. Incluyen humor negro, desnudos de caricatura, insinuaciones sexuales y referencias a drogas. Son locales y decorativas, así que los dos jugadores online pueden ver bromas distintas. Activa la preferencia de movimiento reducido del sistema para ocultarlas.

- En Ajustes puedes cambiar teclas, sonido, dificultad, rondas y efectos. Asignar una tecla ocupada intercambia ambas teclas. Prueba las combinaciones en esa pantalla para detectar limitaciones del teclado.
- El sonido empieza tras la primera interacción. Los ajustes se conservan en el navegador cuando el almacenamiento local está disponible. Las reglas de partida se aplican al iniciar un combate nuevo.

</details>

## Desarrollo

El motor simula el combate a 60 pasos por segundo. El navegador dibuja la acción con Canvas 2D y sintetiza el sonido con Web Audio. Los ajustes se guardan en el almacenamiento local del navegador cuando está disponible.

| Ruta | Contenido |
|---|---|
| [src/](src/) | Módulos TypeScript, plantilla HTML y estilos |
| [art/](art/) | Ilustraciones y hojas de sprites originales en PNG |
| [assets/](assets/) | Retratos, escenarios y atlas WebP que consume la compilación |
| [scripts/](scripts/) | Empaquetado del juego y procesamiento de imágenes |
| [tests/](tests/) | Pruebas del motor, controles, gráficos y navegador |

Edita las fuentes y ejecuta **`npm run build`** después de cada cambio. El empaquetador sobrescribe el HTML completo. Conserva en Git tanto los originales de `art/` como los WebP de `assets/`. El selector solo muestra un luchador si encuentra su retrato y ambas paletas.

### Pruebas y herramientas

Ejecuta `npm test` con Node.js 24 o superior para probar el motor. Instala las herramientas con `npm install` para comprobar tipos, trabajar con imágenes o ejecutar Playwright.

| Comando | Qué hace |
|---|---|
| `npm run check` | Comprueba los tipos con TypeScript sin generar archivos. |
| `npm run art` | Regenera los recursos WebP a partir de los PNG con Sharp. Vuelve a compilar después. |
| `npm run check:art` | Revisa dimensiones, anclajes y transparencias de los atlas. |
| `npm run smoke` | Prueba el HTML compilado en Chrome con Playwright. |
| `npm run check:stance` | Comprueba las posturas de guardia. |
| `npm run check:hud` | Comprueba el marcador de combate. |
| `npm run check:ultrawide` | Comprueba el encuadre, los cambios de tamaño, las escenas aleatorias y el movimiento reducido en Chrome. |
| `npm run bench` | Mide el rendimiento de la selección y del entrenamiento. |
| `npm run balance -- 180 540 --pairs` | Simula 16.200 rondas en los 45 cruces, alternando lados y estilos de presión, distancia y defensa. Usa 180 semillas a partir de la 540. Cada empate suma medio punto. |

Para las pruebas de navegador, compila primero e instala Chrome o usa Edge con `$env:BROWSER = "msedge"` en PowerShell. Las capturas van a `.qa/`. Durante una partida, **F2** muestra las zonas de impacto en rojo y las vulnerables en verde.

<details>
<summary><strong>Mapa del código</strong></summary>

| Archivo | Función |
|---|---|
| src/content.ts | Parámetros de combate, movimientos, poses, personaje, escenario y teclas predeterminadas |
| src/islantilla.ts y src/stickers.ts | Mar, gaviotas e iconos pixelados de los ataques |
| src/colombinas.ts | Iluminación de la feria, fuegos artificiales y reflejos en la ría |
| src/paco.ts | Perfil del inventor, aparatos y dibujo de la tostada |
| src/emilio.ts y src/excavator.ts | Perfil de Emilio, brazo hidráulico, humo y efectos de DJ |
| src/juan.ts | Guantazos, paciencia y poses de Juan |
| src/lazaro.ts, src/drone.ts y src/cabaret.ts | Perfil de Lázaro, vuelos del dron y cabaré de Bangkok |
| src/coca.ts | Perfil de Coca, ataques y recuperación de energía |
| src/aj.ts | Perfil de AJ, técnicas, frases y parámetros del contador de pasos |
| src/pilar.ts | Perfil de Pilar, verbos irregulares, frases y avisos |
| src/seba.ts, src/indie.ts y src/market.ts | Perfil de Seba, interés compuesto, vinilos, café y gráfico de bolsa |
| src/fede.ts | Perfil de Fede, mate y pasiva de chamuyo |
| src/combat.ts | Simulación a 60 pasos por segundo, CPU, colisiones y arbitraje de rondas sin DOM |
| src/styles.ts | Secuencias personales, efectos y tiempos |
| src/trip.ts | Túnel de color, nube y hoja de Coca |
| src/entrances.ts | Entradas de los personajes al inicio de cada ronda |
| src/animation.ts y src/sprites.ts | Elección de poses, fotogramas de KO y dibujo de celdas compartido |
| src/arcade.ts | Secuencias de ataque, fallos, transiciones de guardia, giros, miradas y finales de ronda según los tiempos del combate |
| src/renderer.ts | Canvas 2D, efectos, HUD y visualización de colisiones |
| src/boom.ts | Rótulo de la descarga de Churumbel |
| src/cinema.ts | Presentaciones, remates y desenlaces de los definitivos |
| src/impact.ts | Reacciones, cámara, estelas y chispas de contacto |
| src/main.ts | Menús, navegación, entrada y coordinación de la simulación |
| src/gamepads.ts | Detección, asignación de lados y lectura del stick y botones |
| src/roster.ts | Plantel, cursores y confirmaciones independientes |
| src/audio.ts | Secuenciador y síntesis de música y efectos mediante Web Audio |
| src/preferences.ts | Validación y almacenamiento local de preferencias |
| src/lettering.ts | Logotipo y tipografía arcade vectorial |
| scripts/atlas.cjs | Importación de sprites, recorte, transparencia y segunda paleta |
| scripts/arcade.cjs | Recorte y alineación por el pie de apoyo de ambas paletas. Se regenera con `node scripts/atlas.cjs --arcade` |
| scripts/build.mjs | Empaquetado de módulos, estilos y recursos en un HTML autónomo |

Edita las fuentes y vuelve a compilar. El HTML se regenera por completo. Las importaciones internas usan rutas relativas del mismo directorio. La compilación elimina las anotaciones de TypeScript y el chequeo de tipos se ejecuta por separado.

</details>

## Despliegue en Vercel

Importa el repositorio de GitHub en [Vercel](https://vercel.com/new) desde la raíz. El archivo `vercel.json` configura la compilación, la salida estática y la región de la API. Conecta un almacén **Vercel Blob privado** al proyecto para Production y Preview con el prefijo BLOB y autenticación OIDC. El SDK usa `BLOB_STORE_ID` en la función. No copies credenciales al código del navegador.

| Ajuste | Valor |
|---|---|
| Framework Preset | `Other` |
| Node.js Version | `24.x` |
| Install Command | `npm install --omit=dev` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Para probar en local, ejecuta `npm run dev` y abre [el servidor local](http://127.0.0.1:4173) en dos ventanas visibles. Usa la misma API de salas con almacenamiento en memoria, sin credenciales. Para ejecutar la prueba en dos procesos de Chrome con Playwright, instala las dependencias de desarrollo, compila y ejecuta `npm run check:online`.

La función `POST /api/rooms` reserva cada plaza en Blob privado. Una escritura condicional evita que dos invitados se queden con la misma plaza. Cada navegador usa una credencial propia para volver a conectarse. Si se pierde la respuesta HTTP al entrar, el mismo invitado puede repetir la petición. El anfitrión consulta la sala hasta que entre un rival. Al salir pide eliminar el registro. Las invitaciones caducan a los cinco minutos, se pueden recuperar conexiones durante cuatro horas desde la entrada y Blob tiene un TTL de respaldo de un día. Producción y pruebas usan prefijos distintos.

La función `/api/relay` usa WebSockets con Fluid Compute en París. Comprueba el origen y la credencial de cada plaza. Reenvía los paquetes numerados al contrincante sin escribir los golpes en Blob. El tráfico y el tiempo de conexión consumen cuota de Vercel. El servidor no arbitra el combate. Los clientes conservan los últimos 256 paquetes y vuelven a enviar solo los que falten al reconectar. El rollback sigue limitado a diez pasos.

En Hobby la función se cierra a los 300 segundos. Ambos clientes intentan volver a emparejarse cuando se corta un socket. La reserva en Blob es compartida, pero los sockets se emparejan en memoria por instancia. Si Vercel los distribuye entre instancias diferentes, los clientes reintentan a intervalos distintos. No hay garantía de que coincidan. Consulta [WebSockets en Vercel](https://vercel.com/docs/functions/websockets).

Para publicar automáticamente los cambios de `main`, usa esa rama como rama de producción. Tras el primer despliegue, abre la URL del proyecto y comprueba que puedes iniciar una partida.

Git ignora el HTML generado, `dist/`, `.vercel/`, las capturas, los vídeos de prueba y los paquetes históricos. Vercel publica `dist/index.html` junto a la función `api/rooms.js`.

[Configuración de compilación de Vercel](https://vercel.com/docs/builds/configure-a-build) · [Integración con Git](https://vercel.com/docs/git)

<details>
<summary><strong>Notas de versiones anteriores</strong></summary>

### Fede · v0.18

Fede entra con la bandera argentina, lanza mates y embiste con la parrilla. Tiene 24 poses, una camiseta violeta para el segundo jugador y diálogos propios con todos sus rivales.

### Marcador y piques · v0.17

- Los rombos marcan las rondas ganadas. La vida se vuelve roja al llegar al 25 % y el reloj cambia de color en los últimos 10 segundos.
- La barra de energía muestra el botón de la definitiva al llenarse. En entrenamiento, el siguiente paso del combo aparece en amarillo.
- Para provocar, pulsa Q u O con las teclas predeterminadas. En pausa se muestran las asignaciones actuales. Los bocadillos identifican al hablante incluso si se cruzan los luchadores.
- El marcador conserva el recuento de golpes unos instantes después del combo. La ventana para enlazar movimientos sigue siendo la misma.
- El público comenta el desenlace de la ronda. El ganador tiene su retrato en la pantalla final y el perdedor puede dar su versión de los hechos.

### Guardia y desplazamientos · v0.16

- Los nueve luchadores respiran y cambian el peso de una pierna a otra con los pies apoyados en el suelo. La selección y la pantalla de versus usan la misma guardia.
- Al avanzar sale primero el pie delantero. Al retroceder sale el trasero. Los pasos se ajustan a la distancia recorrida y se acortan al frenar.
- Las dos paletas de cada personaje comparten la misma animación. Juan tiene una postura adicional al perder la paciencia y Coca respira en la tumbona sin mover la silla.

### Ajustes de la versión 0.11.1

- Las patadas al despegar conservan el avance del salto. Si se pulsa saltar junto con un especial de suelo o un agarre, se ejecuta la técnica de suelo.
- El KO conserva el fotograma de contacto. Las caídas de patada fuerte pasan por el suelo antes de la recuperación y Coca vuelve a sacar el portátil al provocar.
- En entrenamiento, ambos jugadores pueden lanzar el definitivo desde el primer instante. Los golpes simultáneos toman la furia y la postura de cada luchador antes de aplicar el daño.
- El selector usa direcciones cortas para las imágenes en navegadores compatibles. La playa reutiliza la espuma entre cambios de oleaje y el juego omite el dibujado del combate mientras lo tapa la cinemática.

</details>
