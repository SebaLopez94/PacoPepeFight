// Each pairing is directional. The first player to provoke sets up the joke.
type Exchange = readonly [opener: string, reply: string]
const exchanges: Record<string, Record<string, Exchange>> = {
  fede: {
    paco: ['¿Inventaste algo pa coger, genio?', 'Unas pinzas.\n¿Qué se te ha caío?'],
    emilio: ['Poné algo pa chapar, boludo.', '¿Te vale el cierre del local?'],
    juan: ['¡Qué lengua, hijo de puta!\n¿Vos también estás en Tinder?', '¡YO ESTOY EN LA COLA\nDE LAS GAMBAS!'],
    churumbel: ['Con tanto anillo, boludo,\n¿cuántas veces te casaste?', 'Ninguna. Por eso tengo oro.'],
    aj: ['Anoche no paraban de gritarme\n«¡Más duro, más duro!»', 'A mí igual. Me hicieron soplar\nen un tubito.'],
    coca: ['Una piba me pidió hierba\ny le cebé un mate.', 'Qué manera de joder una cita.'],
    seba: ['¿Tu novia te grita en japonés\ncuando se calienta?', 'Sí. Y se enciende el ventilador.'],
    pilar: ['Pilar, ¿cómo se dice en inglés\n«te comería toda»?', 'En tu caso, «I wish».'],
    lazaro: ['¿Conocés el polvo del viajero?', 'Sí, llevo tres días en el Rocío.'],
    fede: ['¡Mirá qué fachero, la puta madre!', '¡Por fin uno que me daría bola!'],
  },
  paco: {
    fede: ['Te he hecho un traductor de piropos.', '¿Por qué traduce todo\ncomo «qué pelotudo»?'],
    churumbel: ['Te he inventao un dedal antibalas.', '¿Y ahora por dónde sale la bala?'],
    aj: ['Andrés, he inventao una cama\nque te lleva al trabajo.', '¿Tú me quieres matar?'],
    coca: ['Coca, mira. Un mechero solar.', 'Paco, son las tres de la mañana.'],
    seba: ['Este botón te lleva a Japón\nsin salir de casa.', 'Eso es el botón del anime, Paco.'],
    pilar: ['Este boli corrige solo.', '¿Y cómo ha suspendido el boli?'],
    lazaro: ['He inventao una maleta\nque llega un día antes.', '¿Y cómo meto la ropa mañana?'],
    juan: ['He hecho un plato que cuenta\nlas gambas que te comes.', '¡QUÍTAME ESE CHIVATO DE AQUÍ!'],
    emilio: ['Mira, un cenicero con Bluetooth.', '¿Y pa qué quiero yo oír la ceniza?'],
    paco: ['¡Funciona la fotocopiadora!', 'Sí. Y sigo debiendo la hipoteca.'],
  },
  emilio: {
    fede: ['Fede, ¿te pongo un temita largo?', 'Dale, que la última vez\nacabé antes que la intro.'],
    paco: ['¿Me haces unos cascos sin cable?', 'Toma las tijeras.'],
    churumbel: ['Churumbel, ¿me das fuego?', '¿Tú has visto una gasolinera\ncon anillos?'],
    aj: ['Andrés, te he puesto en lista.', '¿En la del especialista?'],
    coca: ['Coca, ¿me lías uno normal?', '¿Normal pa ti o normal pa mí?'],
    seba: ['¿Te pongo algo de Japón?', 'El yen a doscientos, por favor.'],
    pilar: ['¿Tú me pones un cinco?', 'Si le quitas el bombo al timbre.'],
    lazaro: ['¿Tú no estabas en Tailandia?', 'Sí. Se escucha desde allí.'],
    juan: ['Juan, ¿te echo otra palá?', '¡DE ENSALADILLA, COMPI!'],
    emilio: ['¿Quién está pinchando entonces?', 'El de la radial. Ni se ha enterao.'],
  },
  juan: {
    fede: ['¡QUITA LA MANO DE MI CHORIZO!', 'Pará, Juan, que eso\nme lo dicen a mí.'],
    paco: ['¡ME HAS TIRAO LA TOSTÁ!', 'Tú has pedío una volando.'],

    emilio: ['¡BAJA ESO, QUE ESTOY COMIENDO!', 'Es el ralentí, Juan.'],
    churumbel: ['¡QUITA EL DEDO DE MI PLATO!', '¿Y con qué te señalo la mosca?'],
    aj: ['¡COMPI, HAS TOSÍO EN LA TORTILLA!', 'Es que si toso en el codo,\nse me cae la tortilla.'],
    coca: ['¡TÚ HAS PEDÍO MEDIA RACIÓN!', 'Y me he comío media.\nLa tuya.'],
    seba: ['¡SUELTA ESA GAMBA, COMPI!', 'La compré cuando estaba baja.'],
    pilar: ['¡QUE NO SE METE LA MANO!', 'Muy bien, Juan.\nAhora con la voz de interior.'],
    lazaro: ['¡QUE TE HE VISTO MOJAR DOS VECES!', 'Una fue ayer.\nTengo la hora de Bangkok.'],
    juan: ['¡A VER QUIÉN TOCA LA ÚLTIMA!', '¡QUE SE ENFRÍE!'],
  },
  churumbel: {
    fede: ['¿Tú ligas con ese bigotillo?', '¿Y vos con ese dedo pedís\ntaxis o hacés feliz a alguien?'],
    paco: ['Paco, ¿eso explota?', 'En las instrucciones pone que no.\nLas he escrito yo.'],

    emilio: ['¡Arriba las caras, Palini!', 'Tú deja el dedo ahí.\nQue me falta una aguja.'],
    juan: ['¿Ves este dedo, Juan?', '¡COMO LO METAS EN EL ALIOLI…!'],
    lazaro: ['¡Arriba las caras!', '¡Espera, que tengo la mía\nen el otro pantalón!'],
    churumbel: ['¡Requetona!\n¿Tú quién eres?', 'Baja el dedo y lo bajo yo.'],
    aj: ['¡Te parto como una gamba!', '¿Me lo puedes poner por escrito?\nEs pa la baja.'],
    coca: ['Coca, ¿cuántos dedos ves?', 'Uno. Pero lo estoy oyendo\npor los dos lados.'],
    seba: ['¡Seba! ¿Cómo se dice BOOM\nen japonés?', 'Igual, pero con subtítulos.'],
    pilar: ['Pilar, ¿puedo ir al baño?', 'En inglés, Churumbel.\nY baja el dedo.'],
  },
  aj: {
    fede: ['Fede, ¿tú también acabas\nsudando y sin aliento?', 'Sí, boludo. Pero a mí\nme dicen «¿ya?».'],
    paco: ['¿Tienes algo pa la tos?', 'Un silenciador. Te vas a hinchar\nde toser, pero yo duermo.'],

    emilio: ['Emilio, me pita el oído.', 'Es la marcha atrás, Andrés.\n¡Apártate!'],
    juan: ['¿Me das una palmadita?\nSe me ha quedao algo aquí.', '¡TE LO SACO POR LA OREJA!'],
    lazaro: [
      '¿Tú cómo haces para viajar tanto?',
      'Le doy a «confirmar» donde tú\nle das a «ya os digo algo».',
    ],
    churumbel: ['¿Eso del dedo duele mucho?', 'Ayer señalé la farmacia.\nHoy es un solar.'],
    aj: ['¿Quedamos el sábado?', 'No puedo.\n¿Qué sábado?'],
    coca: [
      'Coca, ¿me cubres en la daily?\nEstoy malo.',
      'Ya he tosido por ti.\nHan dicho «salud, Andrés».',
    ],
    seba: [
      '¿Otra vez a Japón?\nDile a ella que venga un día.',
      'Tú estás a dos calles del bar\ny tampoco vienes.',
    ],
    pilar: ['Pilar, hoy falto. Tengo 37,1.', 'De fiebre, ¿no?\nDe asistencia ni de coña.'],
  },
  coca: {
    fede: ['¿Tú también le das a la verde?', 'Sí, pero yo después\nme acuerdo de con quién cogí.'],
    paco: ['Paco, el ventilador echa calor.', 'Es de Sevilla. ¿Qué va a echar?'],

    emilio: ['¿Tú también ves humo?', 'El tuyo sí. El mío ya se ha ido.'],
    juan: ['Juan, ¿tú te vas a comer eso?', '¡SI TODAVÍA NO LO HAN TRAÍO!'],
    lazaro: ['¿El dron ese aguanta dos gramos?', 'Coca, te he dicho que graba en 4K.'],
    churumbel: ['¿Me das fuego, Churumbel?', '¿Con este dedo?\n¿Tú has visto cómo está el monte?'],
    aj: ['Andrés, sal de casa, hombre.\nQue te dé el aire.', '¡El aire fue lo que me puso así!'],
    coca: ['¿A ti te ha subido ya?', 'Coca, le estás hablando\nal espejo.'],
    seba: [
      'Seba, tu waifu está a 2 km de mí.\nLo pone en el anuncio.',
      '¡Me cago en la puta!\n¡Y yo en Osaka!',
    ],
    pilar: ['¿Cómo se dice «voy ciego»\nen inglés?', 'En tu caso, «as usual».'],
  },
  seba: {
    fede: ['Mi waifu dice que eres un capullo.', '¿Y pagás por eso, boludo?\nA mí me lo dicen gratis.'],
    paco: ['¿Cuánto vale la patente?', 'Doce euros. Te doy veinte\nsi te llevas el aparato.'],

    emilio: ['¿Tú en qué fondo inviertes?', 'En el de la zanja.\nLlevo dos metros.'],
    juan: ['Si dividimos la cuenta entre seis…', '¡LAS CROQUETAS TAMBIÉN, SEBA!'],
    lazaro: [
      'Yo en Japón desconecto del curro.',
      'Seba, me revisaste el código\ndesde un váter con wifi.',
    ],
    churumbel: ['Ese anillo, ¿es una inversión?', 'Sí. Te lo dejo marcao\ny ya tienes un sello.'],
    aj: ['En Japón hay gente que muere\nde tanto trabajar.', '¿Y tú por qué te crees\nque no voy?'],
    coca: [
      'Si dejas los porros,\nte da para ir a Japón.',
      'Con dos caladas estoy en Kioto.\nY duermo en mi casa.',
    ],
    seba: ['¿Por qué te llama «mi amor»\nmi waifu?', 'Has pagado el plan familiar.'],
    pilar: ['Pilar, ¿me subes el 4,9 al cinco?', '¿Ahora sí quieres que\nintervenga el Estado?'],
  },
  pilar: {
    fede: ['Fede, conjúgame el verbo ligar.', 'Yo ligo, vos ligás…\nél se va a casa con la que me gusta.'],
    paco: ['Paco, esto no tiene ni pies\nni cabeza.', 'Espérate, que se lo monto.'],

    emilio: ['Emilio, el verbo «to dig».', 'Dig, dug, dug.\nY a las tres, pa casa.'],
    juan: ['Juan, saca la lengua.\nVamos a practicar la TH.', '¡TE VA A SALIR A TI SOLA!'],
    lazaro: [
      'Lázaro, define «ir de paso».',
      'Llevo tres años en Chiang Mai\ny no he deshecho la mochila.',
    ],
    churumbel: ['Churumbel, usa «boom»\nen una oración.', 'Padre nuestro que estás en…\n¡BOOOOOM!'],
    aj: [
      'Según tu justificante, tienes\n«inserte dolencia aquí».',
      'Y eso que me lo han cogido\na tiempo.',
    ],
    coca: ['Coca, ¿qué viene\ndespués de «high»?', 'Dos pizzas familiares\ny un poquito de paranoia.'],
    seba: [
      'Traduce «imaginary girlfriend».\nSin mirar el fondo del móvil.',
      '«Imaginary» sobra.\nMe cobra todos los meses.',
    ],
    pilar: [
      'Este ha entregado en blanco.\n¿Qué le ponemos?',
      'Un cinco. Es el único\nque no ha usado ChatGPT.',
    ],
  },
  lazaro: {
    fede: ['¿Has follao en un avión?', 'Casi. Me bajé el pantalón\ny era el control de seguridad.'],
    paco: ['¿Eso lleva inteligencia artificial?', 'Lleva dos pilas y una aceituna.'],

    emilio: ['¿Has pinchao en Ibiza?', 'Una tubería.\nSalí hasta en el periódico.'],
    juan: ['En Tailandia se come con la mano.', '¡PUES ALLÍ LA METES!'],
    churumbel: ['Mi dron sigue el dedo que señala.', 'Pues mira dónde está Portugal.'],
    aj: [
      'Andrés, he conocido a tu médico\nen un hostal de Bangkok.',
      '¡Con razón me han dao cita\npa marzo!',
    ],
    coca: [
      'Coca, he programado el dron\npara que siga al que más se mueva.',
      'Pues lleva media hora\nsiguiendo a mi toalla.',
    ],
    seba: ['Seba, mi IA ya liga en japonés.', 'Pues dile que deje de escribirle\na mi novia.'],
    pilar: [
      'Pilar, te he hecho una IA\nque corrige los exámenes.',
      'Estupendo. Ya puede discutir\ncon la madre del niño.',
    ],
    lazaro: ['¡Hostia! ¿Tú de dónde eres?', 'De Huelva. ¿Tú no serás\nel que me subalquila mi piso?'],
  },
}

export function exchange(speaker: string, rival: string): Exchange | undefined {
  return exchanges[speaker]?.[rival]
}
