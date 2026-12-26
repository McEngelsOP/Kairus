# Kairus 4.1.0 para Android

Esta rama incluye el código listo para compilar desde la raíz y una versión web autónoma en [Kairus.html](Kairus.html). Los archivos ZIP y los flujos de compilación anteriores corresponden a versiones históricas. La [versión publicada 4.0.0](https://github.com/McEngelsOP/Kairus/releases/tag/v4.0.0) sigue disponible.

**Para probar la 4.1.0 junto a la versión estable**, instala `Kairus-4.1.0-Prueba.apk`. Aparece como **Kairus Prueba** y tiene su propio almacenamiento. Mantén instalada la 4.0.0. Para probar tus datos, guarda una copia desde **Yo → Copia y restauración** en la versión estable y restáurala en **Kairus Prueba**. Cada app conserva sus movimientos por separado.

## Novedades

- Toca Ingresos o Gastos para filtrar. El ojo oculta los importes y las notas de Inicio. El calendario y los informes conservan sus importes visibles.
- Usa **+ → Registro rápido** y escribe «Gasté 18,50 en taxi ayer». Revisa categoría, fecha y cuenta antes de guardar. Al cambiar de tipo se conservan el importe y la nota.
- Toca un movimiento para editarlo, duplicarlo con fecha de hoy o eliminarlo. Tienes unos segundos para deshacer el borrado. Los duplicados se revisan antes de guardar y omiten el comprobante y la repetición.
- Consulta tu presupuesto en Inicio y revisa los próximos pagos vencidos. Pulsa una categoría en Gráficos o Informes para ver sus movimientos.
- En **Yo → Sonido y movimiento** puedes desactivar la respuesta táctil, activar sonidos o reducir las animaciones. Kairus también respeta la preferencia de movimiento del sistema.
- Se conservan los iconos de la app, el logo y el logotipo originales. El prototipo Lumi queda fuera de la aplicación.

## Asistente y modelo en el teléfono

Las consultas de gastos, ingresos, categorías y presupuesto se resuelven en el dispositivo mediante los movimientos registrados. Para pedir orientación general, abre **Yo → Modelo local** o toca el acceso del asistente. Pulsa **Descargar · 547 MB**. Puedes pausar, reanudar, descartar el archivo parcial o eliminar el modelo instalado sin tocar tus movimientos.

Requiere Android 8 o superior, un proceso de 64 bits, aproximadamente 3 GB de RAM como mínimo y 1,2 GB libres para el archivo y la caché de ejecución. Se recomienda Wi-Fi y mantener la app abierta durante la descarga. Si el proceso se cierra, vuelve al mismo menú para reanudarla. Si el servidor no acepta una descarga parcial, el archivo se vuelve a descargar. El rendimiento y la compatibilidad dependen de la memoria libre y del procesador.

El archivo [Qwen 2.5 0.5B Instruct, cuantizado a 8 bits](https://huggingface.co/litert-community/Qwen2.5-0.5B-Instruct/tree/49bfd323c25c9dae2118906e1f3ffd16e0729b13) se descarga desde Hugging Face por HTTPS. Kairus verifica los 546 660 344 bytes y el SHA-256 `e608953f169aeb1bd7b9155fec2559825e08453fc209b84eda3a781ed0452fd2` antes de instalarlo en almacenamiento privado. El modelo se ejecuta con Google MediaPipe en la CPU. Solo recibe la pregunta escrita e instrucciones generales. No accede al registro ni se incluye en la copia de seguridad. Las respuestas generadas pueden contener errores.

## Servicios de Google en Android

En **Yo → Servicios de Google** eliges qué abrir. Cada acción comunica un archivo o un evento a la aplicación correspondiente mediante un intent de Android. La app de destino gestiona la cuenta, la ubicación y la confirmación. Si no está instalada, Android ofrece el selector de aplicaciones compatibles.

| Servicio | Qué recibe |
| --- | --- |
| Google Drive | Una copia `.kairus` con tus datos y comprobantes. El archivo no está cifrado. |
| Hojas de cálculo de Google | Un libro `.xlsx` con los movimientos y cuentas para abrirlo o guardarlo. |
| Google Calendar | Una propuesta de evento diario a la hora elegida, sin importes. Revisa la frecuencia y las alertas antes de guardar. |

No hay sincronización automática ni claves de API incluidas. Solo se comparte el archivo seleccionado con acceso temporal de lectura. Los archivos de exportación permanecen en la caché privada y se limpian al iniciar la aplicación una vez transcurridas 24 horas.

## Registro local

App móvil de registro de gastos, ingresos y transferencias para Android e iOS. La interfaz parte de `reference/money-tracker.html`. Conserva el diseño, los iconos, la navegación, el calendario y el teclado de ese prototipo.

Kairus abre en Inicio al cargar el registro local. Los registros, las cuentas, los comprobantes y las preferencias se guardan en el dispositivo. La interfaz se empaqueta dentro de cada app con Capacitor y funciona sin servidor. Los importes se calculan en centavos. Cambiar de moneda modifica el símbolo y el código que se muestran. Las transferencias solo ajustan el saldo de las dos cuentas.

| Apartado | Funciones |
| --- | --- |
| Inicio | Movimientos por mes y día, calendario, búsqueda desde el calendario, edición y eliminación. |
| Gráficos | Categorías, importes diarios y últimos seis meses. |
| Informes | Presupuesto por mes, cuentas y patrimonio. |
| Yo | Apodo, idioma, moneda, estilo de iconos, recordatorios, movimientos recurrentes, Excel con gráficos y copias de seguridad. |
| + | Gastos, ingresos y transferencias con calculadora, categoría, cuenta, fecha, nota, comprobante y repetición. |
| Asistente | Resúmenes calculados con los datos del dispositivo y registro rápido a partir de texto. El dictado exige un motor y un idioma locales disponibles. |

Los vencimientos se registran o se omiten en **Yo → Movimientos recurrentes**. Los avisos diarios se programan en la app instalada con permiso de notificaciones.

En **Yo → Copia y restauración**, guarda un archivo `.kairus` y elígelo en el dispositivo de destino. Las copias anteriores siguen siendo compatibles. La restauración muestra el contenido antes de reemplazar los datos. Los recordatorios se configuran de nuevo en el dispositivo de destino.

En **Yo → Exportar a Excel**, descarga un `.xlsx` con todo el historial. El libro incluye cinco hojas con movimientos, meses, categorías y cuentas, además de dos gráficos editables en Resumen.

## Android

Requiere Node.js 22 o superior, JDK 21 y Android SDK 36.

```bash
npm ci
npm run mobile:android
cd android
./gradlew :app:assemblePreview :app:testPreviewUnitTest
```

El APK de prueba se genera en `android/app/build/outputs/apk/preview/app-preview.apk`. Esta variante usa el identificador `com.mcengels.kairus.preview` y la clave local de depuración. La depuración de la app está desactivada. Para actualizar una instalación de prueba hay que conservar su clave de firma.

El comando `npm run android:apk` desde la raíz genera el APK de desarrollo con el identificador de la versión estable. Una firma diferente impide actualizar directamente esa versión. Desinstalarla borra los datos privados del teléfono.

## iOS

El proyecto apunta a iPhone con iOS 16 o posterior. En una Mac con Xcode 26 o superior:

```bash
npm ci
npm run mobile:ios
npm run ios:open
```

Selecciona el equipo de firma en Xcode para instalar en un iPhone autorizado. La distribución por TestFlight o App Store requiere el archivo firmado y la cuenta de Apple Developer correspondiente.

## Verificación local

```bash
npm ci
npm run check
npm test
npm run mobile:android
cd android
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

`index.html` y `src/original.css` contienen la interfaz del prototipo. `src/original.js` conecta los controles con `src/model.js` y `src/storage.js`. Los comandos móviles empaquetan esos recursos y los sincronizan en `android/` e `ios/`.

Con un dispositivo de prueba conectado, `./gradlew :app:connectedDebugAndroidTest` verifica el paquete y ejecuta una consulta sin conexión si ya se descargó el modelo en ese dispositivo. Si falta, la prueba de inferencia se omite.

## Archivo HTML

Descarga `Kairus.html` de esta rama y ábrelo con un navegador. La versión anterior se conserva en [reference/Kairus-4.0.0.html](reference/Kairus-4.0.0.html). Si usabas ese prototipo, conserva el archivo y tus datos originales. No se migran automáticamente. Los accesos nativos a Google y al modelo requieren la app Android. El archivo incluye la interfaz y el código completo, funciona sin conexión y guarda sus datos en ese navegador. Usa **Yo → Copia y restauración** para trasladar el registro a otro navegador o a la app instalada. En el HTML, los recordatorios se descargan como un archivo de calendario.

Para regenerar el archivo desde el código ejecuta

```bash
npm ci
npm run build:html
```


### Pruebas de interfaz táctil

Ejecuta `npx playwright install chromium` una vez y después `npm run test:mobile`. También puedes indicar la ruta de un Chromium instalado en la variable `CHROMIUM_PATH`. Las pruebas ejecutan la compilación web en 320 × 640 y 360 × 800 con toques, con y sin movimiento reducido. Usan datos ficticios y simulan el puente nativo para comprobar las solicitudes a Drive, Hojas de cálculo, Calendar y el modelo. La prueba de inferencia en Android es independiente.
