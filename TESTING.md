# Testing - NeuroAegis

Resumen de cómo ejecutar las suites de tests y buenas prácticas para evitar flakiness.

## Resumen rápido
- `packages/*` usan Vitest (v4) para la mayoría de las librerías.
- `apps/windows` usa Vitest + `jsdom` y contiene un `test.setup.ts` con mocks de `Audio`, `localStorage` y `HTMLMediaElement.play` para evitar errores en Node.
- `Nueva carpeta` contiene paquetes que usan Jest/pnpm; puede requerir `pnpm install` en esa subcarpeta o instalar dependencias desde la raíz.

## Ejecutar tests por paquete
- Packages (ejemplo `packages/core`):
  - `npm --prefix packages/core run test:run` (ejecución única)
  - `npm --prefix packages/core run test:coverage` (con reporte de cobertura)

- Apps (ejemplo `apps/windows`):
  - `cd apps/windows`
  - `npx vitest run --coverage`
  - Nota: `apps/windows/vitest.config.ts` carga `./test.setup.ts` para polyfills y mocks; no ejecutes desde la raíz si ves `ReferenceError: document is not defined`.

- Subproyectos con `pnpm` (ejemplo `Nueva carpeta`):
  - Entra a la carpeta y ejecuta `pnpm install` (si usas pnpm). Si no usas pnpm, instala las dependencias necesarias en la raíz (p. ej. `import-local`) para que Jest pueda ejecutarse.
  - Luego ejecuta `npm --prefix "Nueva carpeta/packages/core-logic" test` o el script `test` definido en el `package.json` del subpaquete.

## Buenas prácticas para evitar flakiness
- Mocks de APIs de navegador globales (ej: `Audio`, `localStorage`, `window`, `history`) en `setupFiles` evitan errores en entornos Node.
- Evitar tests que dependan de tiempos reales; usar `vi.useFakeTimers()` donde corresponda y limpiar `vi.restoreAllMocks()` en `afterEach`.
- Para APIs no implementadas por jsdom (p. ej. `HTMLMediaElement.play`), proveer un `setup` que defina `play` como Promise.resolve() o mock con control de éxito/fallo para escenarios específicos.
- Re-run en CI con `--runInBand` si ves flakiness por concurrencia (opcional).

## Hooks y librerías con comportamiento asíncrono
- Para tests que interactúan con IndexedDB (Loki) o WatermelonDB, limpiar la base de datos entre pruebas y preferir `setup`/`teardown` asíncronos.

## Debugging
- Usa `npx vitest --ui` para abrir la interfaz de Vitest y re-ejecutar pruebas interactivamente.
- Para Jest, usa `npx jest --runInBand --detectOpenHandles`.

## CI (GitHub Actions)
Se añadió un workflow para ejecutar las suites de tests y generar reportes de cobertura automáticamente en cada push/PR.

- Archivo: `.github/workflows/tests.yml`
- Acciones que realiza:
  - `npm --prefix packages/core run test:coverage`
  - `cd apps/windows && npx vitest run --coverage`
  - Sube los reportes de cobertura como artifacts (`coverage-reports`).

Consejos para CI:
- Forzar ejecución desde la carpeta del paquete (`cd apps/windows`) evita errores por configuración de entorno (jsdom).
- Si usas `pnpm` en subcarpetas, asegúrate de instalar dependencias allí o adaptar el workflow para usar `pnpm install` en esas rutas.

## Notas de cambios recientes
- Se añadió `apps/windows/test.setup.ts` y se actualizó `apps/windows/vitest.config.ts` para cargarlo (mocks de `Audio`, `HTMLMediaElement.play`, `localStorage`).
- Se instaló `import-local` en la raíz para ayudar a ejecutar Jest en subpaquetes que lo requieran.

---

Si quieres, puedo añadir comandos de CI en `.github/workflows` para ejecutar automáticamente estas suites en cada push/PR.