# Versiones del motor

Cada versión indica qué cambia para los juegos personalizados y para la web que los sirve. Un juego publicado puede seguir usando la versión con la que se creó.

## 0.22.0

- Entrada pública en `sdk/` para comprobar un paquete, previsualizar los golpes, simular un combate y consultar el catálogo. Los archivos de `src/` pueden moverse sin afectar a quien la use.
- El reproductor acepta una ruta base y la plaza del invitado mediante `hostPage`. Sin opciones funciona igual que antes.
- Los repartos personalizados de 2 a 4 luchadores usan todo el ancho del selector.
- `dist/play/release.json` indica la versión del motor y las del contrato.
- El formato de los paquetes no cambia.
