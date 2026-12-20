// Each pairing is directional. The first player to provoke sets up the joke.
type Exchange = readonly [opener: string, reply: string]
const exchanges: Record<string, Record<string, Exchange>> = {
  churumbel: {
    churumbel: ['¿Quién coño te ha dao\nmis anillos?', 'El que te dio mi cara de cabrón.'],
    aj: ['¡Te parto como una gamba!', '¿Me lo puedes poner por escrito?\nEs pa la baja.'],
    coca: ['Coca, ¿cuántos dedos ves?', 'Uno. Pero lo estoy oyendo\npor los dos lados.'],
    seba: ['¡Seba! ¿Cómo se dice BOOM\nen japonés?', 'Igual, pero con subtítulos.'],
    pilar: ['¿Puedo ir al baño, maestra?', 'Con ese dedo levantado\nmás te vale ir solo.'],
    lazaro: [
      '¿Pa qué coño quieres un dron\nsi ya ves por encima de la tapia?',
      'Pa ver dónde acaba tu frente.',
    ],
    juan: ['¿Ves este dedo, Juan?', '¡COMO LO METAS EN EL ALIOLI\nTE LO SIRVO EMPANAO!'],
    emilio: ['¡Arriba las caras, Palini!', 'Tú deja el dedo ahí.\nQue me falta una aguja.'],
    paco: [
      'Paco, ¿qué pasa si aprieto aquí?',
      'Que llamas al seguro.\nAhora diles que ha sío sin querer.',
    ],
    fede: ['¿Tú ligas con ese bigotillo?', '¿Y vos con ese dedo pedís\ntaxis o hacés feliz a alguien?'],
  },
  aj: {
    churumbel: ['¿Eso del dedo duele mucho?', 'Ayer señalé la farmacia.\nHoy es un solar.'],
    aj: ['¿Quedamos cuando estemos buenos?', 'Tú no has querío quedar\nen tu puta vida, Andrés.'],
    coca: [
      'Coca, ¿me cubres en la daily?\nEstoy malo.',
      'Ya he tosido por ti.\nHan dicho «salud, Andrés».',
    ],
    seba: [
      '¿Otra vez a Japón, cabrón?\nDile a ella que venga un día.',
      'Tú vives encima del bar\ny te conectas por Teams.',
    ],
    pilar: ['Pilar, no voy. Tengo 37,1.', '¿De fiebre o de faltas\npor semana, pedazo de vago?'],
    lazaro: [
      '¿Tú cómo haces para viajar tanto?',
      'Le doy a «confirmar» donde tú\nle das a «ya os digo algo».',
    ],
    juan: [
      '¿Me das un golpecito en la espalda?\nA ver si echo el moco.',
      '¡COMO CAIGA EN EL PLATO\nTE LO COMES CON PAN!',
    ],
    emilio: [
      'Emilio, llevo tres días con pitos.',
      'Es la marcha atrás, carajote.\n¡Sal de la puta zanja!',
    ],
    paco: ['¿Tienes algo pa la tos?', 'Un silenciador. Te vas a hinchar\nde toser, pero yo duermo.'],
    fede: [
      'Fede, ¿tú también acabas\nsudando y sin aliento?',
      'Sí, boludo. Pero a mí\nme dicen «¿ya?».',
    ],
  },
  coca: {
    churumbel: ['¿Me das fuego, Churumbel?', '¿Con este dedo?\n¿Tú has visto cómo está el monte?'],
    aj: [
      'Andrés, vente a la playa, coño.\nQue te dé el aire.',
      'La última vez que me dio\nme tiré tres semanas de baja.',
    ],
    coca: ['¿Cuántos nos hemos fumao, tío?', 'Ni puta idea.\nYo soy tu reflejo en la nevera.'],
    seba: [
      'Seba, tu waifu está a 2 km de mí.\nLo pone en el anuncio.',
      '¡Me cago en la puta!\n¡Y yo en Osaka!',
    ],
    pilar: ['¿Cómo se dice «voy ciego»\nen inglés?', 'En tu caso, «as usual».'],
    lazaro: [
      '¿El dron ese aguanta dos gramos?',
      'Coca, a ti te grabo en 4K.\nA la Guardia Civil se lo paso en HD.',
    ],
    juan: ['Juan, ¿tú te vas a comer eso?', '¡SI TODAVÍA NO LO HAN TRAÍO!'],
    emilio: ['¿Tú también ves humo?', 'El tuyo sí. El mío ya se ha ido.'],
    paco: [
      'Paco, tu puta aspiradora\nse ha tragao mi hierba.',
      'Por eso lleva media hora\ndándole vueltas a la nevera.',
    ],
    fede: [
      '¿Otro audio de mierda, Fede?\n¿Qué le has dicho a la chavala?',
      '«Hola». El resto son disculpas.',
    ],
  },
  seba: {
    churumbel: ['¿Qué haces con la aguja del plato?', 'Quitándome una gamba, cabrón.'],
    aj: ['En Japón hay gente que muere\nde tanto trabajar.', '¿Y tú por qué te crees\nque no voy?'],
    coca: [
      'Si dejas los porros,\nte da para ir a Japón.',
      'Con dos caladas estoy en Kioto.\nY duermo en mi casa.',
    ],
    seba: ['Ese grupo lo descubrí yo.', 'Tú me pasaste el enlace, cabrón.\nAhora somos once.'],
    pilar: ['Pilar, ¿me subes el 4,9 al cinco?', '¿Ahora sí quieres que\nintervenga el Estado?'],
    lazaro: [
      'En Japón desconecto del curro.',
      'Me rechazaste un pull request\ndesde un puto váter de Tokio.',
    ],
    juan: ['¿Dividimos la cuenta entre seis?', '¡Y LAS CROQUETAS, HIJO DE PUTA!\n¡Y LAS CROQUETAS!'],
    emilio: [
      '¿Diez oyentes al mes, Emilio?\nAhora sí me mola tu música.',
      'Son los de la obra, gilipollas.\nNo se pueden ir.',
    ],
    paco: ['Paco, ¿qué origen tiene este café?', 'El termo de ayer.\n¿Te pongo la finca también?'],
    fede: ['Mi waifu dice que eres un capullo.', '¿Y pagás por eso, boludo?\nA mí me lo dicen gratis.'],
  },
  pilar: {
    churumbel: ['Churumbel, usa «boom»\nen una oración.', 'Padre nuestro que estás en…\n¡BOOOOOM!'],
    aj: [
      'Pone «inserte dolencia aquí».\nEres un cutre hasta pa mentir.',
      'Pues el médico lo ha firmao.\nSuspéndelo a él.',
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
    lazaro: [
      'Lázaro, traduce «get lost».',
      '«Piérdete». Me lo dice mi madre\ncada vez que vuelvo sin avisar.',
    ],
    juan: [
      'Juan, saca la lengua.\nVamos a practicar la TH.',
      '¡TÚ METE MANO EN MI PLATO\nY TE SALE EL «FUCK» SOLO!',
    ],
    emilio: [
      'Dime los tres tiempos de «cavar».',
      'Antes del café, después del café\ny mañana, que hoy no da tiempo.',
    ],
    paco: ['Paco, esto no tiene ni pies\nni cabeza.', 'Espérate, que se lo monto.'],
    fede: ['Conjuga «ligar», Fede.', 'Yo ligo, vos ligás.\nEl hijo de puta de él se la lleva.'],
  },
  lazaro: {
    churumbel: [
      'Mi dron sigue lo que señales.',
      'Pues apunta a tomar por culo.\nQue hay sitio pa aterrizar.',
    ],
    aj: [
      'Andrés, he conocido a tu médico\nen un hostal de Bangkok.',
      '¡Con razón me han dao cita\npa marzo!',
    ],
    coca: [
      'He programao el dron pa seguir\nal que más se mueva.',
      'Pues lleva media hora\nsiguiendo a mi puta toalla.',
    ],
    seba: [
      'Mi IA liga en japonés, cabrón.',
      'Dile que deje de escribirle\na mi mujer. Me gasta los tokens.',
    ],
    pilar: [
      'Pilar, te he hecho una IA\nque corrige los exámenes.',
      'Estupendo. Ya puede discutir\ncon la madre del niño.',
    ],
    lazaro: ['¡Hostia! ¿Tú de dónde eres?', 'De Huelva. ¿Tú eres el cabrón\nque me subalquila mi piso?'],
    juan: ['En Tailandia se come con la mano.', '¡PUES ALLÍ LA METES!'],
    emilio: ['¿Tú pinchas en funerales?', 'Sí. ¿Te apunto como DJ\no como difunto?'],
    paco: [
      'Paco, ¿tu seguro de viaje\nme cubre en Bangkok?',
      'Sí, con dos metros de tierra.\nLa lápida te la haces tú.',
    ],
    fede: ['¿Has follao en un avión?', 'Casi. Me bajé el pantalón\ny era el control de seguridad.'],
  },
  juan: {
    churumbel: ['¡QUITA EL DEDO DE MI PLATO!', '¿Y con qué te señalo la mosca?'],
    aj: ['¡HAS TOSÍO EN LA TORTILLA,\nHIJO DE PUTA!', 'Es pa que compartas algo\naparte de la cuenta.'],
    coca: ['¡TÚ HAS PEDÍO MEDIA RACIÓN!', 'Y me he comío media.\nLa tuya.'],
    seba: ['¡COMPI! ¡ESA GAMBA ERA MÍA!', 'Era pública. La he privatizado.'],
    pilar: ['¡QUE NO SE METE LA MANO!', 'Muy bien, Juan.\nAhora con la voz de interior.'],
    lazaro: ['¡HAS MOJAO DOS VECES, CABRÓN!', 'En Bangkok ya es mañana.\nEs otro desayuno.'],
    juan: ['¡A VER QUIÉN TOCA LA ÚLTIMA!', '¡QUE SE ENFRÍE!'],
    emilio: [
      '¡BAJA EL BOMBO, COÑO!\n¡QUE SE ME MUEVE LA SOPA!',
      'Eso es el ralentí.\nComo meta segunda, bebes.',
    ],
    paco: ['¡TU PUTA TOSTADORA ME MUERDE!', 'Te ha reconocío la huella.\nMe debías seis desayunos.'],
    fede: ['¡QUITA LA MANO DE MI CHORIZO!', 'Pará, Juan, que eso\nme lo dicen a mí.'],
  },
  emilio: {
    churumbel: ['Churumbel, ¿me das fuego?', '¿Tú has visto una gasolinera\ncon anillos?'],
    aj: ['Andrés, te he puesto en lista.', '¿En la del especialista?'],
    coca: ['Coca, ¿me lías uno normal?', '¿Normal pa ti o normal pa mí?'],
    seba: [
      '¿Te pongo algo que no haya oído\nni Dios, Seba?',
      'Como sea otra puta vez la radial\nme voy.',
    ],
    pilar: ['Profe, ¿qué tal mi sesión?', 'Tienes un diez en repetir curso.'],
    lazaro: [
      '¿Qué haces aquí, cabrón?\n¿No estabas en Tailandia?',
      'He venío a pedirte que bajes\nel puto bombo. Se oye allí.',
    ],
    juan: ['¿Te echo otra palá, Juan?', '¡DE ENSALADILLA, COÑO!\n¡QUE ME HAS TAPAO EL COCHE!'],
    emilio: ['¿Quién está pinchando entonces?', 'El de la radial. Ni se ha enterao.'],
    paco: ['¿Me haces unos cascos sin cable?', 'Toma las tijeras.'],
    fede: ['Fede, ¿te pongo algo largo?', 'Poné mi audio, boludo.\nEs lo único que me dura.'],
  },
  paco: {
    churumbel: ['Te he inventao un dedal antibalas.', '¿Y ahora por dónde sale la bala?'],
    aj: ['Andrés, he inventao una cama\nque te lleva al trabajo.', '¡Tú eres un hijo de puta, Paco!'],
    coca: [
      'He inventao un cenicero\nque te avisa si te pasas.',
      'Pues quítale la puta alarma.\nLleva tres días sonando.',
    ],
    seba: [
      'He inventao una novia\nque te dice siempre que sí.',
      'Ponle «aceptar cookies»\ny ya tienes la mía.',
    ],
    pilar: ['Este boli corrige solo.', '¿Y cómo ha suspendido el boli?'],
    lazaro: ['He inventao una maleta\nque llega un día antes.', '¿Y cómo meto la ropa mañana?'],
    juan: ['He hecho un plato que cuenta\nlas gambas que te comes.', '¡QUÍTAME ESE CHIVATO DE AQUÍ!'],
    emilio: ['He hecho unos cascos\nque quitan el ruido.', '¿Y de qué coño vivo yo ahora?'],
    paco: ['¡Funciona la puta clonadora!', 'Qué va. Soy tu avalista.\nDame mi dinero.'],
    fede: ['Te he inventao un condón con GPS.', '¿Pa encontrar dónde carajo\nlo guardé en 2017?'],
  },
  fede: {
    churumbel: ['Con tanto anillo, boludo,\n¿cuántas veces te casaste?', 'Ninguna. Por eso tengo oro.'],
    aj: [
      'Anoche no paraban de gritarme\n«¡Más duro, más duro!»',
      'A mí igual. Me hicieron soplar\nen un tubito.',
    ],
    coca: ['Che, vendeme algo pa olvidar\na mi ex, boludo.', '¿La morena?\nTambién me ha comprao.'],
    seba: ['¿Tu novia gime en japonés?', 'Sí. A la tuya le da la risa\ncuando te quitas los vaqueros.'],
    pilar: ['Pilar, ¿cómo se dice en inglés\n«te comería toda»?', 'En tu caso, «I wish».'],
    lazaro: ['Che, con tantas millas\n¿te sobra un asiento?', 'Sí, el de al lao de tu cita.'],
    juan: [
      '¡Qué lengua tenés, hijo de puta!\n¿Vos también estás en Tinder?',
      '¡ESTOY SACANDO LA GAMBA\nDEL FONDO DEL VASO, IMBÉCIL!',
    ],
    emilio: ['Poné algo pa chapar, boludo.', '¿Te vale el cierre del local?'],
    paco: ['¿Me inventás algo pa durar más?', 'Una foto, Fede.'],
    fede: ['¡Mirá qué fachero, la puta madre!', '¡Por fin uno que me daría bola!'],
  },
}
export function exchange(speaker: string, rival: string): Exchange | undefined {
  return exchanges[speaker]?.[rival]
}
