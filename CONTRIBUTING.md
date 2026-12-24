# Contribuir a Marea

¡Gracias por tu interés en contribuir! Marea es un proyecto open source y cualquier ayuda cuenta: reportar bugs, proponer ideas, mejorar la documentación, traducir, diseñar, escribir pruebas o enviar código.

Al participar en este proyecto aceptas cumplir nuestro [Código de Conducta](CODE_OF_CONDUCT.md). Para vulnerabilidades de seguridad, sigue el proceso privado de [SECURITY.md](SECURITY.md) y **no** abras un issue público.

## Formas de contribuir

- **Reportar bugs:** usa la plantilla de [nuevo issue](https://github.com/JavierAsh/marea-finanzas/issues/new/choose) e incluye pasos para reproducir, versión y entorno.
- **Proponer funcionalidades:** abre un issue con la plantilla de solicitud de funcionalidad antes de implementar cambios grandes.
- **Documentación:** mejoras al README, guías, textos de la interfaz o comentarios del código.
- **Diseño y accesibilidad:** mejoras visuales, contraste, navegación por teclado, lectores de pantalla o experiencia móvil.
- **Pruebas:** nuevos casos E2E en `scripts/e2e.mjs` o mejoras a la infraestructura de pruebas.
- **Código:** busca issues con las etiquetas [`good first issue`](https://github.com/JavierAsh/marea-finanzas/labels/good%20first%20issue) o [`help wanted`](https://github.com/JavierAsh/marea-finanzas/labels/help%20wanted).

## Preparar el entorno

Requisitos: Node.js 20+ (recomendado 22) y npm.

```bash
# 1. Haz fork del repositorio en GitHub y clónalo
git clone https://github.com/<tu-usuario>/marea-finanzas.git
cd marea-finanzas
git remote add upstream https://github.com/JavierAsh/marea-finanzas.git

# 2. Instala dependencias
npm install

# 3. Ejecuta en modo local, sin necesidad de Supabase
npm run dev:local
```

La app queda disponible en `http://localhost:5173`. Para trabajar con Supabase necesitas tu propio proyecto y un `.env` (ver [README](README.md#configurar-supabase)); nunca compartas tus credenciales.

## Flujo de trabajo

1. **Sincroniza** tu `main` con `upstream/main` y crea una rama desde ahí.
2. Usa nombres descriptivos:
   - `feat/resumen-metas`
   - `fix/saldo-transferencia-multidivisa`
   - `docs/guia-supabase`
   - `chore/actualizar-dependencias`
3. Haz cambios pequeños y enfocados. Evita mezclar refactors amplios con correcciones puntuales.
4. Sigue las convenciones del proyecto (detalladas en [Estilo de código](#estilo-de-código)): interfaz en español, Tailwind con tokens semánticos, TypeScript estricto, redondeo monetario a 2 decimales y fechas `YYYY-MM-DD`.
5. Verifica antes de subir:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build

   # En otra terminal:
   npm run dev:local -- --port 5173 --strictPort

   npm run test:e2e

   # Si tocas la sincronización, cierra ese servidor y usa:
   npm run dev:sync
   npm run test:e2e:sync
   ```
6. Si el cambio es visible para el usuario, añade una entrada en [`CHANGELOG.md`](CHANGELOG.md) bajo `[Unreleased]`. No cambies la versión ni crees releases en un PR normal.
7. Abre un **pull request** hacia `main` completando la plantilla. El CI ejecutará lint, tests unitarios, typecheck, build, auditoría de dependencias de producción, E2E y CodeQL; Vercel generará un preview automático.

## Convenciones de commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/):

```text
feat: añade presupuestos por semana
fix: corrige conversión al editar transferencias
docs: actualiza guía de configuración de Supabase
chore(ci): actualiza actions/checkout
refactor: simplifica el cálculo de saldos
test(e2e): cubre la edición de deudas
```

Tipos frecuentes: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`. El asunto en minúsculas, modo imperativo y sin punto final. Si el cambio rompe compatibilidad, indícalo con `!` o una sección `BREAKING CHANGE`.

## Estilo de código

- **TypeScript:** modo `strict`, sin variables/parámetros sin usar; evita `any` salvo justificación.
- **React:** componentes funcionales y hooks; mantén la lógica de dominio en `src/lib/` y el estado global en `src/store/AppProvider.tsx`.
- **Estilos:** Tailwind CSS 4 y tokens definidos en `src/index.css` (`bg-surface`, `text-muted`, `border-border`, `text-primary`…). Reutiliza los componentes de `src/components/ui/`.
- **Formularios:** sigue el patrón de los modales existentes (estado local, validación con mensaje y `toast` al guardar).
- **Monedas y fechas:** usa `formatMoney`/`<Money>`, `roundTo` y los helpers de `src/lib/finance.ts`.
- **Gráficos:** son componentes SVG/HTML propios en `src/components/charts.tsx`; no añadas librerías de gráficos pesadas sin justificarlo.
- **Calidad:** el proyecto usa **Biome** para lint/formato (`npm run lint`, `npm run lint:fix`) y **Vitest** para tests unitarios (`npm test`). La lógica nueva de dominio debe incluir tests en `src/lib/*.test.ts`.
- **Textos:** español claro y consistente con la interfaz existente.

## Pull requests

Un buen PR:

- Tiene un título claro (estilo Conventional Commit) y describe el problema y la solución.
- Enlaza el issue relacionado (`Closes #12`).
- Incluye pruebas o pasos manuales de verificación.
- Adjunta capturas en tema claro/oscuro o móvil/escritorio si cambia la interfaz.
- No contiene secretos, datos personales ni capturas con información real.

El mantenedor revisará el PR y podrá pedir cambios. Los PRs se integran con **squash merge** una vez que el CI esté en verde. Las ramas se eliminan automáticamente al mergear.

## Releases (mantenedor)

Las versiones siguen [SemVer](https://semver.org/lang/es/) con sufijo `-beta.N` durante la beta. El proceso está documentado en el [README](README.md#versionado-y-releases). Los pushes a `main` despliegan automáticamente en producción con Vercel.

## ¿Dudas?

- Para preguntas generales usa [GitHub Discussions](https://github.com/JavierAsh/marea-finanzas/discussions).
- Para problemas concretos, abre un issue.
- Para asuntos de seguridad, usa el reporte privado en [SECURITY.md](SECURITY.md).

¡Gracias por hacer Marea mejor!
