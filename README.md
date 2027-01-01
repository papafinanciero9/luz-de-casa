# Luz de casa

Cuándo cargar el coche eléctrico y poner la lavadora, el lavavajillas y la secadora según el precio regulado de la luz (PVPC), con historial de precios y análisis de tus facturas. Aplicación web instalable, sin registro ni servidor. Los datos se quedan en el dispositivo.

- Sin compilación: la carpeta `docs` es la web. GitHub Pages publica la carpeta `/docs`.
- Los precios se leen desde el navegador en la API pública de Red Eléctrica (`apidatos.ree.es`). Si no responde o le falta algún día, se piden a su otro servidor, ESIOS (`api.esios.ree.es`). `docs/precios/historico.json` es el punto de partida: la app pide sola los días que faltan.
- Con cada cambio hay que subir el número de `VERSION` en `docs/sw.js`, para que los móviles descarguen la versión nueva.
- **No subas copias de seguridad ni facturas al repositorio**: contienen datos personales.

| Archivo | Contenido |
| --- | --- |
| `docs/js/core.js` | Cálculo puro: horas, precios, mejor hueco, impuestos y bono social |
| `docs/js/app.js` | Precios, guardado local, pantallas y copias |
| `tests/calculo.js` | Pruebas del cálculo: `node tests/calculo.js` |
| `tests/navegador.js` | Recorre la app en Chromium: `node tests/navegador.js` (necesita Playwright) |

La carga del coche se calcula con el porcentaje de batería al enchufar y la batería neta del coche elegido. Parte de un 12 % de pérdidas y se ajusta con las cargas que se apuntan: las que empezaron con una batería parecida pesan más.

Las horas son peninsulares y tienen en cuenta los días de 23 y 25 horas. Los festivos nacionales cuentan como fin de semana para el horario del coche; los autonómicos y locales, no. La tipografía es [Inter](https://rsms.me/inter/) (licencia OFL).
