# Paco Pepe Fights

**Juego de lucha 2D para navegador, con piques de bar y combates en la costa de Huelva.** Paco Pepe dispara tostadas con manteca, Pilar te planta un 4,9 y Emilio entra en la pista con una excavadora a 180 BPM.

![Paco Pepe con su invento frente a la Giralda al atardecer](assets/ui/cover.webp)

[Inicio rápido](#inicio-rápido) · [Cómo jugar](#cómo-jugar) · [Controles](#controles) · [Luchadores](#luchadores) · [Motor](#desarrollo) · [Pruebas](#pruebas-y-herramientas) · [Vercel](#despliegue-en-vercel)

## Inicio rápido

Si ya tienes **PacoPepeFights.html**, ábrelo con Chrome o Edge de escritorio. Incluye los gráficos y el sonido. Los modos locales funcionan sin conexión. Para crear una sala necesitas la versión web.

Para arrancar desde el repositorio, instala [Node.js](https://nodejs.org/) 24 o superior y ejecuta estos comandos en la raíz.

```sh
npm install
npm run dev
```

Abre [Paco Pepe Fights](http://127.0.0.1:4173/) para jugar con los 10 luchadores originales o [Liga de Chatarra](http://127.0.0.1:4173/play/?pack=liga) para probar el mismo motor con 20 robots. Para probar una sala, abre el mismo juego en dos ventanas visibles. El servidor escucha en `127.0.0.1` y guarda las salas en memoria. Al cerrarlo se pierden las salas.

Si solo quieres generar el HTML original, basta con Node.js y `npm run build`. El archivo se crea en la raíz del proyecto.

## Laboratorio de definitivas

Con `npm run dev` en marcha, abre el [reparto original](http://127.0.0.1:4173/?preview=ultimate) o [Liga de Chatarra](http://127.0.0.1:4173/play/?pack=liga&preview=ultimate). Elige luchador, rival y plantilla. En Liga también puedes probar las 12 mecánicas. Para comparar dos efectos en el mismo instante, pausa, arrastra la barra y avanza fotograma a fotograma.

El laboratorio simula impacto, KO, defensa, fallo por distancia, interrupción y choque. La respuesta depende de la mecánica. Por ejemplo, la guardia no detiene `execution`. Los cambios son temporales. Para conservarlos, configura [la escena de la definitiva](PACKS.md#definitivas) en el manifiesto.

### Crear una escena propia

Abre [Alud de chatarra en el laboratorio](http://127.0.0.1:4173/play/?pack=liga&preview=ultimate&fighter=bot-14) con el servidor local en marcha. Titanio se convierte en un muñeco de nieve con esquís. Prueba «Impacto», «Defensa» y «Fuera de alcance» para comparar la trayectoria de la bola. El remate incluye una lluvia de llaves inglesas.

El ejemplo está en el luchador `bot-14` de [Liga de Chatarra](content/liga/game.json). Puedes sustituir sus dibujos por otros PNG o WebP y cambiar las trayectorias sin programar una plantilla. Consulta [cómo escribir una coreografía](PACKS.md#coreografías).

### Comparar el balance de las definitivas

Cada semilla enfrenta las 12 mecánicas al mismo rival en ambos lados del escenario. Se alternan los diez kits de Liga de Chatarra y las nueve combinaciones de presión, distancia y defensa. Los bots del simulador reconocen el barrido bajo, intentan saltar la ejecución y buscan un ataque para responder con la contra. La CPU del juego se mantiene igual.

Para repetir la comparación entre los balances 2 y 3, usa las mismas 5.400 semillas a partir de la 5.400. El tercer comando rota también las doce definitivas del rival.

```sh
npm run balance:ultimates -- 5400 5400 --balance=2
npm run balance:ultimates -- 5400 5400 --balance=3
npm run balance:ultimates -- 3240 10800 --balance=3 --all
```

Sin argumentos se ejecutan 270 semillas contra `rush`, `wave` y `barrage`. `score` es el porcentaje de puntos por ronda, con medio punto por empate. `delta` mide la diferencia en puntos porcentuales respecto a la media de esas tres mecánicas con el mismo rival. `ci95` da el margen aproximado del 95 % para esa diferencia por semilla. Las columnas de estilo desglosan la diferencia según el rival.

Usa `--blind` para probar bots sin respuestas específicas y `--charged` para dar energía máxima inicial al luchador evaluado. `--json` con `npm run --silent` facilita comparar ejecuciones. Los resultados dependen de las decisiones de los bots y de los kits disponibles.

## Juegos personalizados

El [reparto original](content/paco/game.json) y [Liga de Chatarra](content/liga/game.json) utilizan el mismo [esquema JSON v2](contracts/game.schema.json). Cada luchador agrupa sus datos en `identity`, `appearance`, `combat`, `dialogue` y `attackNames`. Para crear otro juego, parte de Liga de Chatarra. Admite de 2 a 20 luchadores, de 1 a 4 escenarios y habilidades del [catálogo](contracts/kits.json).

La migración es directa. El motor rechaza los manifiestos v1. Consulta el [ejemplo de luchador y las claves de ataque](PACKS.md#formato-de-un-luchador) para adaptar otros repartos.

Con las dependencias instaladas, valida la carpeta y genera una copia autónoma de la demo.

```sh
npm run validate:game -- content/liga
npm run build:game -- content/liga
```

El segundo comando genera `PacoPepeFights-liga.html`. La [guía de juegos personalizados](PACKS.md) detalla las dimensiones de los sprites, la versión del contenido y cómo servir los recursos en la web.

## Cómo jugar

En **móvil o tableta**, abre la versión web. Puedes girar el dispositivo durante la partida. Si tienes bloqueado el giro automático, toca el icono amarillo de rotación. En horizontal la cámara deja espacio para los controles laterales. En vertical aparecen debajo del escenario y, si hay espacio, se muestra el siguiente paso de tu combo en amarillo.

- Toca tu personaje y después el del rival. Para corregir una elección toca su tarjeta y elige otro retrato. Pulsa **Elegir mapa**, toca los escenarios para verlos y confirma con **Luchar**.
- La web móvil carga primero la portada y los retratos. Al pulsar **Jugar** prepara los mapas y, al confirmar la pareja, descarga las animaciones necesarias. Si la conexión se interrumpe, usa **Reintentar descarga**.
- Desliza el pulgar izquierdo por la cruceta para andar, saltar o agacharte. Puedes saltar en diagonal, tocar dos veces para correr y mantener atrás para bloquear.
- Con el pulgar derecho pulsa **PUÑO** o **PIE**, o sus variantes **+** para golpes fuertes. **ESP** lanza el especial, hacia el rival + **ESP** hace una embestida y abajo + **ESP** hace un gancho. **FIN** se ilumina con la energía al 100 %.
- Para jugar cada uno desde su móvil, entra en **Jugar online** y comparte el enlace de la sala. En **Dos jugadores** en un mismo dispositivo, J1 usa la pantalla y J2 necesita un mando o el teclado.

1. Pulsa **Intro** y elige **Dos jugadores**, **Contra CPU** o **Entrenamiento**. Para **Jugar online**, sigue los pasos de [salas privadas](#salas-privadas-1-contra-1).
2. Elige luchador con el ratón, el teclado o un mando. En los modos individuales, pulsa **C** para cambiar de rival.
3. Elige el **Bar Paco Pepe**, la **Playa de Islantilla**, **Las Colombinas de Huelva** o la **Rave de Malpica**. Pulsa **Intro** para confirmar y otra vez si quieres saltarte la presentación.

En **Dos jugadores** compartís el mismo equipo. Podéis usar un teclado, combinar teclado y mando o conectar dos mandos.

### Salas privadas 1 contra 1

1. En la web, abre **Jugar → Jugar online → Crear sala**. Pulsa **Copiar enlace** o comparte el código de ocho caracteres. La invitación dura cinco minutos y se cierra cuando se conecta el segundo jugador.
2. Tu colega abre el enlace y pulsa **Unirse a sala**. También puede escribir el código a mano. Comparte la invitación solo con quien vaya a jugar.
3. Cada jugador elige su retrato con el ratón o con ← y →. El anfitrión elige el escenario con ↑ y ↓. La duración y las victorias necesarias se toman de sus ajustes. Pulsad **Estoy listo** cuando hayáis terminado de elegir.
4. En ambos equipos se usan las teclas de **J1** o el primer mando. El anfitrión es el luchador rojo y el invitado el azul. Dos pulsaciones de **Esc** seguidas abandonan el combate. El juego online sigue activo al cambiar de ventana.
5. Para repetir, ambos debéis aceptar la **Revancha**. **Volver a la sala** permite cambiar luchadores y escenario. Si alguien sale o recarga la página, cread una sala nueva.

Los dos jugadores se conectan por WebSocket al mismo servidor. El servidor ve las direcciones IP y los comandos del juego. Los navegadores no se intercambian direcciones IP. El enlace da acceso a la primera persona que se una, así que compártelo en privado.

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

El motor avanza a **60 pasos por segundo**. El navegador dibuja con Canvas 2D a la frecuencia de la pantalla y mezcla música, muestras y efectos con Web Audio. Los ajustes se guardan en el navegador cuando el almacenamiento local está disponible.

| Ruta | Contenido |
|---|---|
| [src/](src/) | Módulos TypeScript, plantilla HTML y estilos |
| [art/](art/) | Ilustraciones y hojas de sprites originales en PNG |
| [assets/](assets/) | Retratos, escenarios, atlas WebP y [muestras de audio con sus créditos](assets/audio/CREDITS.md) |
| [content/](content/) | Manifiesto original y demo de Liga de Chatarra |
| [sdk/](sdk/) | [Entrada pública](PACKS.md#entrada-para-otras-aplicaciones) para las webs que crean o sirven juegos |
| [contracts/](contracts/) | Esquema de los juegos personalizados, habilidades y límites de tamaño y duración |
| [api/](api/) y [server/](server/) | Funciones de Vercel, reservas de plazas y retransmisión por WebSocket |
| [scripts/](scripts/) | Compilación, validación de recursos, servidor local y simulación de enfrentamientos |
| [tests/](tests/) | Pruebas del motor, controles, gráficos y navegador |

Edita las fuentes y vuelve a compilar con `npm run build`. El empaquetador sobrescribe el HTML completo. Si usas `npm run dev`, reinicia el proceso para que sirva el nuevo HTML del juego original. Conserva en Git tanto los originales de `art/` como los WebP de `assets/`.

### Dónde añadir recursos

Las carpetas de `art/` y `assets/` siguen la misma estructura. Por ejemplo, los originales de AJ están en [art/fighters/aj/](art/fighters/aj/) y sus dos paletas, retrato y animaciones en [assets/fighters/aj/](assets/fighters/aj/).

| Carpeta | Contenido |
|---|---|
| `fighters/<id>/` | Hojas, retratos y efectos exclusivos de un luchador |
| `stages/<id>/` | Fondo y variantes de cada escenario. Los elementos comunes de los mapas se guardan en `stages/`. |
| `shared/` | Posturas, reacciones y movimientos compartidos entre luchadores |
| `ui/` | Portada y su variante panorámica |
| [assets/audio/](assets/audio/) | Muestras por tipo de sonido y créditos |

El juego identifica cada WebP y WAV integrado por su nombre sin extensión. Puedes moverlo entre subcarpetas si conservas el nombre. Si dos archivos del mismo tipo se llaman igual, la compilación indica las dos rutas en conflicto. Los [paquetes personalizados](PACKS.md) siguen usando las rutas de su propio manifiesto.

### Cómo se procesa un combate

1. [FightControls](src/input/fight-controls.ts) combina teclado, mandos y controles táctiles. Conserva las pulsaciones breves entre dos pasos de simulación. [FixedClock](src/core/timing.ts) calcula cuántos pasos corresponden a cada fotograma.
2. [Match.step](src/combat/combat.ts) gestiona el reloj y las rondas. Lee las órdenes, avanza las acciones y mueve a los luchadores. [contacts](src/combat/contacts.ts) recoge los impactos de ambos lados antes de que [applyHit](src/combat/hit-resolution.ts) aplique el daño. Así pueden producirse golpes simultáneos.
3. En una sala, [Session](src/online/online.ts) envía la entrada local y [Rollback](src/online/rollback.ts) predice hasta diez pasos. Si llega una orden distinta, repite la simulación desde el estado guardado. Al alcanzar el límite, la sesión conserva las pulsaciones hasta que pueda avanzar.
4. [Renderer](src/render/renderer.ts) compone el escenario, los luchadores, los efectos y el marcador. [Presentation](src/render/presentation.ts) interpola las posiciones y suaviza las correcciones de red. Las colisiones se calculan con las coordenadas de la simulación. Los sonidos y partículas de los impactos online esperan a que se confirmen los eventos.

### Pruebas y herramientas

Después de `npm install`, ejecuta esta secuencia para comprobar un cambio en el motor y probarlo en el navegador.

```sh
npm run check
npm test
npm run build
npm run smoke
```

`npm run check` comprueba los tipos de `src/` y `sdk/`. `npm test` ejecuta las pruebas de Node, incluidas las de combate, controles, salas y sincronización. `npm run smoke` abre el HTML compilado con Playwright y recorre los menús, los escenarios y las acciones de los personajes.

Para las pruebas de navegador instala Chrome o selecciona Edge con `$env:BROWSER = "msedge"` en PowerShell. Las capturas se guardan en `.qa/`. Las pruebas de red arrancan su propio servidor local.

| Comando | Qué hace |
|---|---|
| `npm run check:online` | Conecta dos navegadores y prueba invitación, reconexión, resultado, revancha y salida. |
| `npm run check:mobile` | Emula controles multitáctiles, rotación, pausa y entrada del invitado online. |
| `npm run check:packs` | Compila ambos juegos y prueba la carga de recursos, el aislamiento de salas y los 20 robots de la demo. |
| `npm run check:ultimates` | Después de `check:packs`, prueba el laboratorio de ambos HTML en Chrome, incluida la vista móvil con movimiento reducido. |
| `npm run check:audio` | Comprueba las muestras, el volumen, el silencio y el panorama estéreo en Web Audio. |
| `npm run art` | Regenera los recursos WebP a partir de los PNG con Sharp. Vuelve a compilar después. |
| `npm run check:art` | Revisa dimensiones, anclajes y transparencias de los atlas. |
| `npm run check:resources` | Compara los WebP del juego web y del HTML sin conexión con los originales. Comprueba también la caché y el aviso de descarga incompleta. |
| `npm run smoke` | Prueba el HTML compilado en Chrome con Playwright. |
| `npm run check:stance` | Comprueba el apoyo de los pies y el dibujo de los ataques con ambas paletas. |
| `npm run check:hud` | Revisa la pausa, el indicador de CPU y la pantalla de resultados. |
| `npm run check:ultrawide` | Comprueba el encuadre, los cambios de tamaño, las escenas aleatorias y el movimiento reducido en Chrome. |
| `npm run bench` | Mide el coste de la selección y de 180 fotogramas de entrenamiento en Islantilla. |
| `npm run balance -- 180 540 --pairs` | Simula 16.200 rondas en los 45 cruces, alternando lados y estilos de presión, distancia y defensa. Usa 180 semillas a partir de la 540. Cada empate suma medio punto. |

Durante el combate, **F2** muestra las zonas de impacto en rojo y las vulnerables en verde. **F3** activa el muestreo de FPS, tiempos de dibujo y tirones. El contador empieza de cero al abrirlo y deja de medir al ocultarlo.

Para añadir una prueba de combate, usa [las funciones de duelo](tests/helpers/duel.ts). `playingMatch` omite la introducción y `startDuel` permite fijar la distancia. Si varios personajes comparten una regla, agrupa sus casos como en [proyectiles](tests/projectiles.test.ts). Para probar un luchador en Chrome, [fighter.cjs](tests/helpers/fighter.cjs) prepara el navegador y la selección de personajes.

<details>
<summary><strong>Mapa del código</strong></summary>

| Archivo | Función |
|---|---|
| src/core/content.ts | Parámetros de combate, movimientos, poses, personaje, escenario y teclas predeterminadas |
| src/render/stages/islantilla.ts y src/render/effects/stickers.ts | Mar, gaviotas e iconos pixelados de los ataques |
| src/render/stages/colombinas.ts | Iluminación de la feria, fuegos artificiales y reflejos en la ría |
| src/fighters/paco.ts | Perfil del inventor, aparatos y dibujo de la tostada |
| src/fighters/emilio.ts y src/render/effects/excavator.ts | Perfil de Emilio, brazo hidráulico, humo y efectos de DJ |
| src/fighters/juan.ts | Guantazos, paciencia y poses de Juan |
| src/fighters/lazaro.ts, src/render/effects/drone.ts y src/render/effects/cabaret.ts | Perfil de Lázaro, vuelos del dron y cabaré de Bangkok |
| src/fighters/coca.ts | Perfil de Coca, ataques y recuperación de energía |
| src/fighters/aj.ts | Perfil de AJ, técnicas, frases y parámetros del contador de pasos |
| src/fighters/pilar.ts | Perfil de Pilar, verbos irregulares, frases y avisos |
| src/fighters/seba.ts, src/render/effects/indie.ts y src/render/effects/market.ts | Perfil de Seba, interés compuesto, vinilos, café y gráfico de bolsa |
| src/fighters/fede.ts | Perfil de Fede, mate y pasiva de chamuyo |
| src/combat/combat.ts y src/combat/fighter.ts | Estado de la partida, transiciones de ronda y estado de cada luchador |
| src/combat/combat-input.ts, src/combat/combat-actions.ts y src/combat/cpu.ts | Lectura de órdenes, encadenamiento de ataques y decisiones del rival |
| src/combat/movement.ts y src/combat/passives.ts | Movimiento, separación, pasos, recompensa al cruzar al rival y descanso |
| src/combat/contacts.ts y src/combat/hit-resolution.ts | Detección de impactos, bloqueos y cálculo de daño |
| src/combat/combat-types.ts y src/combat/combat-events.ts | Tipos de acciones, proyectiles e impactos y emisión de eventos |
| src/combat/styles.ts | Secuencias personales, efectos y tiempos |
| src/render/effects/trip.ts | Túnel de color, nube y hoja de Coca |
| src/render/effects/entrances.ts | Entradas de los personajes al inicio de cada ronda |
| src/animation/animation.ts y src/animation/sprites.ts | Elección de poses, fotogramas de KO y dibujo de celdas compartido |
| src/animation/arcade.ts | Secuencias de ataque, fallos, transiciones de guardia, giros, miradas y finales de ronda según los tiempos del combate |
| src/render/renderer.ts y src/render/canvas-painter.ts | Orden de dibujo y operaciones compartidas de Canvas 2D |
| src/render/stages/stage-painter.ts, src/render/stages/venue.ts y src/render/stages/street.ts | Fondos, iluminación, público y escenas ambientales |
| src/render/fighter-painter.ts, src/render/signature-painter.ts y src/render/projectile-painter.ts | Luchadores, acciones propias y proyectiles |
| src/render/effects/fight-particles.ts y src/render/hud.ts | Partículas de combate y marcador |
| src/render/effects/boom.ts | Rótulo de la descarga de Churumbel |
| src/render/effects/cinema.ts | Presentaciones, remates y desenlaces de los definitivos |
| src/render/effects/impact.ts | Reacciones, cámara, estelas y chispas de contacto |
| src/main.ts | Arranque, navegación y coordinación del bucle de juego |
| src/ui/menu.ts, src/ui/settings-menu.ts, src/ui/guide.ts y src/ui/match-screens.ts | Opciones, ajustes, guía, selección de escenario y resultados |
| src/ui/viewport.ts, src/input/touch.ts y src/input/fight-controls.ts | Ajuste a la pantalla, controles táctiles y entrada de ambos jugadores |
| src/ui/lobby.ts y src/online/online.ts | Interfaz de sala, elección de luchadores y ciclo de la sesión |
| src/online/peer.ts, src/online/relay.ts y src/online/rollback.ts | Conexión, recuperación de paquetes y corrección de la simulación |
| src/packs/pack-schema.ts, src/packs/profiles.ts y src/packs/packs.ts | Validación del contrato v2, compilación de perfiles y resolución de recursos |
| src/packs/assets.ts y src/animation/atlas.ts | Carga de imágenes y dibujo de los sprites personalizados |
| src/input/gamepads.ts | Detección, asignación de lados y lectura del stick y botones |
| src/ui/roster.ts | Plantel, cursores y confirmaciones independientes |
| src/audio/audio.ts, src/audio/music.ts y src/audio/instruments.ts | Mezcla de sonido, música y reproducción de muestras |
| src/core/preferences.ts | Validación y almacenamiento local de preferencias |
| src/render/lettering.ts | Logotipo y tipografía arcade vectorial |
| scripts/atlas.cjs | Importación de sprites, recorte, transparencia y segunda paleta |
| scripts/arcade.cjs | Recorte y alineación por el pie de apoyo de ambas paletas. Se regenera con `node scripts/atlas.cjs --arcade` |
| scripts/build.mjs | Empaquetado de módulos, estilos y recursos en un HTML autónomo |

El empaquetador recorre `src/` y sus subcarpetas. Usa importaciones relativas con extensión, por ejemplo `import { Match } from './combat/combat.ts'` desde [src/main.ts](src/main.ts). El HTML conserva la jerarquía en su mapa de importaciones para funcionar también sin conexión. En las pruebas de navegador puedes cargar ese módulo con `import('game/combat/combat.ts')`. Comprueba los tipos por separado con `npm run check`.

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

Publica `dist/` completo. El juego original carga desde `dist/index.html` los gráficos de `dist/art/`. El empaquetador agrupa los WebP sin recomprimirlos y da a cada archivo un nombre basado en su contenido. Así el navegador puede reutilizar los gráficos aunque cambie el código. Para jugar sin servidor, abre `PacoPepeFights.html` en la raíz del proyecto.

El reproductor de juegos personalizados de `dist/play/` busca `/packs/current/game.json` o, si recibe `?pack=liga`, `/packs/liga/game.json`. El servidor local sirve la demo desde `content/liga/`. En producción hay que servir el manifiesto y sus gráficos por separado, como explica [PACKS.md](PACKS.md).

La función `POST /api/rooms` reserva cada plaza en Blob privado. Una escritura condicional evita que dos invitados se queden con la misma plaza. Cada navegador usa una credencial propia para volver a conectarse. Si se pierde la respuesta HTTP al entrar, el mismo invitado puede repetir la petición. El anfitrión consulta la sala hasta que entre un rival. Al salir pide eliminar el registro. Las invitaciones caducan a los cinco minutos, se pueden recuperar conexiones durante cuatro horas desde la entrada y Blob tiene un TTL de respaldo de un día. Producción y pruebas usan prefijos distintos.

La función `/api/relay` usa WebSockets con Fluid Compute en París. Comprueba el origen y la credencial de cada plaza. Reenvía los paquetes numerados al contrincante sin escribir los golpes en Blob. El tráfico y el tiempo de conexión consumen cuota de Vercel. El servidor no arbitra el combate. Los clientes conservan los últimos 256 paquetes y vuelven a enviar solo los que falten al reconectar. El rollback sigue limitado a diez pasos.

El proyecto configura una duración máxima de 300 segundos para `api/relay.js` en [vercel.json](vercel.json). Ambos clientes intentan volver a emparejarse cuando se corta un socket. La reserva en Blob es compartida, pero los sockets se emparejan en memoria por instancia. Si Vercel los distribuye entre instancias diferentes, los clientes reintentan a intervalos distintos. No hay garantía de que coincidan. Consulta [WebSockets en Vercel](https://vercel.com/docs/functions/websockets).

Para publicar automáticamente los cambios de `main`, usa esa rama como rama de producción. Tras el primer despliegue, abre la URL del proyecto y comprueba que puedes iniciar una partida.

Git ignora el HTML generado, `dist/`, `.vercel/`, las capturas, los vídeos de prueba y los paquetes históricos. El despliegue combina la salida de `dist/` con [api/rooms.js](api/rooms.js) y [api/relay.js](api/relay.js).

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
