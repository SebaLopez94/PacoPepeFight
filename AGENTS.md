# Guía para trabajar en Paco Pepe Fight

## Antes de cambiar el motor

Trabaja en una rama desde `main` y envía los cambios mediante una pull request para que el responsable del juego pueda revisarlos. Mantén fuera del repositorio los datos de jugadores y los materiales privados. Para los ejemplos portables usa `content/liga` o personajes ficticios.

Localiza el contrato en [PACKS.md](PACKS.md), `contracts/game.schema.json` y `contracts/kits.json`. El compilador de `src/packs/profiles.ts` resuelve el kit y la definitiva. La interpretación de una biografía pertenece al editor que prepara el paquete. El motor recibe identificadores admitidos y recursos.

## Cambios de combate y presentación

1. Reproduce el caso con un paquete o una secuencia de entradas mínima. Comprueba qué debe cambiar al jugar y qué debe seguir igual.
2. Para una opción nueva de combate revisa el esquema, el catálogo, la compilación y el comportamiento en partida. Conserva los paquetes anteriores y revisa la versión de balance si cambian las reglas.
3. Para un cambio visual mantén el contacto, el alcance, el daño y los tiempos de la simulación. Comprueba también un fallo, un bloqueo y una corrección de red si afecta a los impactos.
4. Si cambia un contrato público, actualiza el ejemplo y las instrucciones de [PACKS.md](PACKS.md). No edites a mano los archivos generados en `dist`.
5. Las webs que crean juegos solo importan `sdk/`. Puedes reorganizar `src/` si `sdk/index.ts` conserva sus nombres y resultados. Si cambia algo que esas webs vean, sube `version` y anótalo en [CHANGELOG.md](CHANGELOG.md). No modifiques `tests/fixtures/packs` para que pase una prueba.

## Verificación

Con Node 24 y las dependencias instaladas, ejecuta `npm run check` y `npm test`. Para el catálogo usa `npm run --silent combat:catalog` y `node --test tests/combat-catalog.test.ts`. Si cambias la carga o los recursos, valida el ejemplo con `npm run validate:game -- content/liga` y prueba el reproductor con `npm run check:packs`.

Describe en la PR el caso que resuelve, la compatibilidad con los paquetes existentes, los comandos ejecutados y cualquier limitación pendiente. Deja la integración en `main` al responsable del repositorio.
