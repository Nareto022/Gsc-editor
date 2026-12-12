# T6 GSC Studio & Custom Camos

> **Software de Libre Uso · Creado por NeroMT**  
> Estudio completo (Web / PWA y Android Jetpack Compose) para editar, validar, compilar **mod menús GSC** y diseñar **camuflajes personalizados (`.iwi`)** 100% offline para **Call of Duty: Black Ops 2 (T6)** en **Plutonium T6 (PC)** y **T6Requiem 2.4.1 (Android)**.

---

## Características Principales

### 1. Editor GSC y Soporte para Carpetas `maps/`
- **Resaltado de sintaxis y autocompletado T6** con reconocimiento de directivas (`#include`), funciones nativas de Black Ops 2, variables e identificadores locales.
- **Modo ligero para scripts masivos**: optimizado para abrir e importar archivos `.txt` o `.gsc` extensos (como bases grandes estilo *Jiggy Mod Menu*) sin bloqueos ni congelamientos.
- **Importación múltiple y carpeta `maps/`**: carga uno o varios archivos `.gsc` / `.txt` o una carpeta `maps/` completa estilo GSC Studio; si los archivos ya están compilados en bytecode `GSC_OBJ`, se descompilan automáticamente con `xensik/gsc-tool`.
- **Asistente de opciones de menú**: inserta rápidamente toggles, entregas de armas, cambios de DVARs y acciones personalizadas.

### 2. Validador T6 y Prevención de `opcode 83`
- Analiza llaves/paréntesis sin cerrar, `;` faltantes, `#include` requeridos (como `maps\mp\_utility` o `maps\mp\gametypes\_hud_util`) y llamadas a funciones no definidas.
- Detecta conflictos frecuentes en **T6Requiem 2.4.1**, como sobrescribir scripts base (`_hud_util.gsc`, `_clientids.gsc`, etc.), condiciones `||` largas o uso de `#using_animtree`.
- Incluye botón **Adaptar a `scripts/mp/` (Seguro)** para renombrar y reubicar paquetes `maps/` evitando fallos `opcode 83`.

### 3. Compilador Nativo (`GSC_OBJ v6`) y Empaquetador
- **Compilación real a bytecode binario `GSC_OBJ v6`** mediante `xensik/gsc-tool` (en el servidor Node/Express de la web y mediante C++/NDK `libt6gsc_native.so` en Android).
- Generador de código intermedio **`.gscasm` (IR)**, minificador seguro (preserva strings e `#include`) y exportación individual, en estructura del juego (`scripts/mp` o `scripts/zm`) o en **paquete `.zip` listo para instalar**.

### 4. Estudio de Custom Camos Offline (`.iwi` BO2)
- Funciona **sin conexión a Internet** tanto en la PWA como en la app Android.
- Compatible con **Multijugador** y **Zombies / Pack-a-Punch**, generando archivos binarios **IWI v27 (`0x1B`)** en **DXT1 / DXT5** con mipmaps completos y soporte de múltiples capas (color, heat, scroll/glow) para camuflajes estáticos y en movimiento (*Obra estática* / *Obra en movimiento*).
- Permite usar patrones procedurales integrados o subir imágenes propias, ajustar brillo, contraste, saturación, tinte, rotación, repetición (*tiling*) y exportar directo a `images/` o en `.zip`.

### 5. Plantillas Listas para Empezar
- Base Mod Menú **Multiplayer / Custom Games**.
- Base Mod Menú **Zombies (ZM)**.
- **Ejemplo Seguro T6Requiem 2.4.1** (sin `opcode 83`).
- Demo diagnóstica de errores para probar el validador.

---

## Rutas de Instalación en el Juego

| Plataforma / Cliente | Scripts GSC | Camuflajes `.iwi` |
| :--- | :--- | :--- |
| **Plutonium T6 (PC)** | `%localappdata%\Plutonium\storage\t6\scripts\mp\` (o `zm\`) | `%localappdata%\Plutonium\storage\t6\images\` |
| **T6Requiem 2.4.1 (Android)** | `t6r/data/scripts/mp/` (o `zm/`) *(requiere `.gsc` compilado; evitar `fast_restart`)* | `t6r/data/images/` |

---

## Ejecución y Compilación

### Versión Web / PWA
Requisitos: **Node.js 20+** (opcional `gsc-tool` compilado en `tools/t6-compiler/t6-gsc-cli` para compilación/descompilación en servidor).

    # Instalar dependencias
    npm install

    # Ejecutar en modo desarrollo (puerto 3000)
    npm run dev

    # Compilar para producción
    npm run build
    npm start

### App Android (Jetpack Compose + NDK)
El repositorio incluye el proyecto Android completo en `app/` y un workflow automático de **GitHub Actions** (`.github/workflows/build-apk.yml`) que:
1. Descarga y prepara `xensik/gsc-tool` para CMake/NDK (`setup-gsc-tool-ndk.sh`).
2. Ejecuta las pruebas unitarias Kotlin (`./gradlew test`).
3. Compila el APK instalable listo para Android.

También puedes descargar todo el proyecto Android directamente desde la pestaña **Android APK** de la interfaz web.

---

## Créditos y Licencia

- **Creador / Dirección del Proyecto:** **NeroMT**
- **Licencia:** **Software de Libre Uso** — Herramienta 100% gratuita y abierta para la comunidad; úsala, compila y exporta mod menús o camos libremente para partidas privadas y locales.
- **Ecosistema y Referencias Técnicas:**
  - **xensik / gsc-tool** — Compilador, descompilador y desensamblador de bytecode `GSC_OBJ v6` (GNU GPLv3).
  - **GSC Studio (iMCSx)** — Referencia clásica de edición GSC y estructura por carpeta `maps/` para Black Ops 2.
  - **Plutonium Camos** — Referencia del flujo de diseño de camuflajes y estructura `.iwi` v27 multi-capa.
  - **Plutonium T6 & T6Requiem 2.4.1** — Soporte de rutas de carga `scripts/mp`, `scripts/zm` e `images/`.￼Enter
