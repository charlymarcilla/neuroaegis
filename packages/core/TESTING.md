# @neuro/core - Testing Documentation

## 📊 Estado del Testing

✅ **Test Suite Configurado:** Vitest v4.0.15  
✅ **Cobertura de Código:** 100% (Statements, Branches, Functions, Lines)  
✅ **Tests Pasados:** 15/15  
✅ **Tiempo de Ejecución:** ~11ms  

---

## 🧪 Ejecutar Tests

### Modo Watch (Desarrollo)
```bash
npm test
```
Ejecuta los tests en modo watch. Los tests se re-ejecutan automáticamente cuando modificas archivos.

### Ejecución Única
```bash
npm run test:run
```
Ejecuta los tests una sola vez y finaliza. Ideal para CI/CD.

### Interfaz Visual
```bash
npm run test:ui
```
Abre una interfaz web interactiva para explorar los tests en `http://localhost:51204` (puerto puede variar).

### Reporte de Cobertura
```bash
npm run test:coverage
```
Genera un reporte completo de cobertura. Los resultados se guardan en:
- **Terminal:** Tabla resumen
- **HTML:** `coverage/index.html` (abre en navegador para explorar)
- **JSON:** `coverage/coverage-final.json`

---

## 📋 Tests Implementados

### `calculateStress()` - 15 tests

#### **Casos Básicos** (3 tests)
- ✅ BPM en reposo sin movimiento → 0
- ✅ BPM elevado sin movimiento → detección correcta
- ✅ BPM bajo → siempre 0

#### **Diferenciación Ejercicio vs Estrés** (3 tests)
- ✅ BPM alto + movimiento alto → 0 (ejercicio)
- ✅ BPM alto + movimiento bajo → estrés detectado
- ✅ Valores moderados → cálculo proporcional

#### **Casos Extremos (Edge Cases)** (4 tests)
- ✅ BPM extremadamente alto con movimiento máximo
- ✅ Nunca retorna valores negativos
- ✅ BPM = 0 sin errores
- ✅ Movimiento negativo (valores inválidos)

#### **Umbrales de Alerta** (3 tests)
- ✅ Nivel BAJO: < 15
- ✅ Nivel MEDIO: 15-30
- ✅ Nivel ALTO: > 30

#### **Consistencia Temporal** (2 tests)
- ✅ Mismo input → mismo output (determinismo)
- ✅ Función pura (sin efectos secundarios)

---

## 🎯 Cobertura Actual

```
----------|---------|----------|---------|---------|-------------------
File      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
----------|---------|----------|---------|---------|-------------------
All files |     100 |      100 |     100 |     100 |
 index.ts |     100 |      100 |     100 |     100 |
----------|---------|----------|---------|---------|-------------------
```

**Meta del Proyecto:** > 80% ✅ **ALCANZADO**

---

## 🔧 Configuración

### `vitest.config.ts`
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/vitest.config.ts'
      ]
    }
  }
});
```

---

## 📝 Convenciones de Testing

### Estructura de Archivos
```
packages/core/
├── index.ts              # Código fuente
├── index.test.ts         # Tests (mismo nombre + .test.ts)
├── vitest.config.ts      # Configuración de Vitest
└── package.json          # Scripts de testing
```

### Naming de Tests
- **describe:** Nombre de la función/módulo
- **it:** Descripción en español de lo que debe hacer
- Usar verbos en infinitivo: "debería...", "debe..."

### Ejemplo de Test
```typescript
import { describe, it, expect } from 'vitest';

describe('calculateStress', () => {
  it('debería retornar 0 cuando BPM está en reposo', () => {
    const reading = { bpm: 60, movementIntensity: 0, timestamp: Date.now() };
    expect(calculateStress(reading)).toBe(0);
  });
});
```

### ⚠️ Temporizadores en tests (timers)

- Evitar espiar directamente `setInterval` o `setTimeout` en tests: los timers pueden comportarse distinto entre entornos (CI, mocks de timers), lo que genera tests frágiles.
- Alternativas recomendadas:
  - Use `waitFor()` de Testing Library para esperar efectos asíncronos de forma idiomática.
  - O use timers falsos (`vi.useFakeTimers()` y `vi.advanceTimersByTime(...)`) para controlar el tiempo de forma determinista.
  - Para lógica que internamente inicia intervalos, prefiera espiar o mockear helpers (por ejemplo, `smoothFadeVolume`) o afirmar efectos observables (volúmenes, estados) en vez de los timers.
- Añada un comentario breve en los tests que usen timeouts para documentar por qué se usaron y cómo podrían volverse más deterministas.

---

## 🚀 Próximos Pasos

### Tests Pendientes
- [ ] Tests para `useBiometricRecorder` hook
- [ ] Tests para `useSmoothedStress` hook  
- [ ] Tests para `useAmbientAudio` hook
- [ ] Tests de integración entre componentes

### Mejoras Futuras
- [ ] Configurar CI/CD con GitHub Actions
- [ ] Agregar tests de performance (benchmarks)
- [ ] Implementar mutation testing (Stryker)
- [ ] Tests E2E con Playwright

---

## 📚 Recursos

- [Vitest Documentation](https://vitest.dev/)
- [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)

---

**Última Actualización:** 14 de Diciembre 2025  
**Mantenido por:** Equipo NeuroAegis
