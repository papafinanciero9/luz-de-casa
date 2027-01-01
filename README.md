# Luz de casa

Cuándo cargar el coche eléctrico según el precio regulado de la luz (PVPC), con registro de cargas, historial de precios y análisis de tus facturas. Aplicación web instalable, sin registro ni servidor. Los datos se quedan en el dispositivo.

- Sin compilación: la carpeta `docs` es la web. GitHub Pages publica la carpeta `/docs`.
- Los precios se leen desde el navegador en la API pública de Red Eléctrica (`apidatos.ree.es`). Si no responde o le falta algún día, se piden a su otro servidor, ESIOS (`api.esios.ree.es`). `docs/precios/historico.json` es el punto de partida: la app pide sola los días que faltan.
- Con cada cambio hay que subir el número de `VERSION` en `docs/sw.js`, para que los móviles descarguen la versión nueva.
- **No subas copias de seguridad ni facturas al repositorio**: contienen datos personales.

| Archivo | Contenido |
| --- | --- |
| `docs/js/core.js` | Cálculo puro: horas, precios, mejor hueco, impuestos y bono social |
| `docs/js/app.js` | Precios, guardado local, pantallas y copias |
| `tests/calculo.js` | Pruebas del cálculo: `node tests/calculo.js` |
| `tests/cargas.js` | Pestaña Cargas, hora límite y cargar hoy o esperar: `node tests/cargas.js` |
| `tests/navegador.js` | Recorre la app en Chromium: `node tests/navegador.js` (necesita Playwright) |

La carga del coche se calcula con el porcentaje de batería al enchufar y la batería neta del coche elegido. Parte de un 12 % de pérdidas y se ajusta con las cargas que se apuntan: las que empezaron con una batería parecida pesan más.

La autonomía se aprende de lo que marca el coche: cada lectura une un porcentaje y unos kilómetros eléctricos. Pesan más las recientes y las de batería alta, y los meses pasados usan sus propias lecturas. Sin lecturas se usa el consumo de la ficha. Con esa autonomía, «¿Me llega?» dice si la batería alcanza para un viaje y hasta qué porcentaje cargar, con un 10 % de margen.

La app pregunta si la hora propuesta va bien. Con «No puedo» descarta ese rato y propone el siguiente más barato; con «Sí», esa hora queda fijada hasta que acaba la carga.

El ahorro frente a la gasolina usa los consumos del coche y el precio del litro que se pongan en su ficha. Ese precio puede ponerse al día solo: la app pide la gasolina 95 una vez al día al Ministerio (`energia.serviciosmin.gob.es`), que no responde a servidores de fuera de España, así que solo puede pedirla el móvil. La app recuerda guardar una copia si pasa un mes y hay cargas o facturas nuevas. El gasto diario de batería sale de tres o más intervalos entre cargas; antes, del que diga el usuario. La salud de la batería compara las primeras cargas con las últimas, cada una frente a lo normal para su porcentaje de inicio.

Las horas son peninsulares y tienen en cuenta los días de 23 y 25 horas. Los festivos nacionales cuentan como fin de semana para el horario del coche; los autonómicos y locales, no. La tipografía es [Inter](https://rsms.me/inter/) (licencia OFL).
