# Marea — Finanzas personales para Venezuela

[![Versión](https://img.shields.io/github/v/release/JavierAsh/marea-finanzas?include_prereleases&label=versi%C3%B3n&color=1552DC)](https://github.com/JavierAsh/marea-finanzas/releases)
[![CI](https://github.com/JavierAsh/marea-finanzas/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JavierAsh/marea-finanzas/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-bienvenidos-brightgreen.svg)](CONTRIBUTING.md)
[![Demo](https://img.shields.io/badge/demo-mareafinanzas.vercel.app-000?logo=vercel)](https://mareafinanzas.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8)](https://web.dev/explore/progressive-web-apps)

**Marea** es una aplicación web instalable (PWA) de finanzas personales pensada para Venezuela: reúne cuentas en bolívares, dólares, euros y cripto, gastos, ingresos, transferencias, presupuestos, metas de ahorro, deudas y cobros, movimientos recurrentes y analíticas en un solo lugar.

> **Beta actual** · `v1.0.0-beta.3` · [Abrir Marea](https://mareafinanzas.vercel.app) · [Releases](https://github.com/JavierAsh/marea-finanzas/releases)

![Inicio de Marea con datos de ejemplo](docs/screenshot.png)

## Contenido

- [Qué es Marea](#qué-es-marea)
- [Características](#características)
- [Stack tecnológico](#stack-tecnológico)
- [Empezar en local](#empezar-en-local)
- [Configurar Supabase (opcional)](#configurar-supabase-opcional)
- [Scripts y pruebas](#scripts-y-pruebas)
- [Despliegue y releases](#despliegue-y-releases)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Contribuir, seguridad y licencia](#contribuir-seguridad-y-licencia)

## Qué es Marea

Marea resuelve un problema cotidiano en Venezuela: llevar tus finanzas cuando el dinero está repartido entre bancos en bolívares, cuentas en dólares, billeteras digitales, efectivo y USDT, con tasas de cambio que cambian a diario.

- **Multidivisa real:** cada cuenta guarda su moneda y los totales se convierten a tu moneda base usando tasas relativas al dólar.
- **Tasas al día:** actualización automática de USD y EUR oficiales (BCV) y dólar paralelo/USDT desde [`ve.dolarapi.com`](https://ve.dolarapi.com/v1/dolares), con edición manual en Ajustes y selector rápido en Inicio.
- **Local-first:** funciona sin conexión y sin cuenta en modo local (`localStorage`); si conectas Supabase, sincroniza entre dispositivos.
- **PWA instalable:** instalable en Android, iOS y escritorio.

Es un proyecto independiente inspirado en apps de finanzas personales como Rial; **no está afiliado a Rial**.

## Características

- **Portada y acceso:** portada pública con demostración interactiva y preguntas frecuentes, acceso con correo o **Continuar con Google** (`/acceso`, `/registro`), bienvenida local (`/empezar`) y páginas legales (`/privacidad`, `/terminos`). Quienes ya tienen sesión o datos locales entran directo al panel.
- **Inicio:** tarjeta principal fija de saldo total con selector rápido de tasa y moneda (`USD`, `EUR`, `USDT` — manteniendo paridad `$1 = 1 USDT` entre cuentas internacionales mientras los bolívares se adaptan a la tasa elegida), botón compacto **Calculadora** (modal para convertir solo divisas ↔ Bs. y compartir datos de pago), selector de tasa en la fila superior y **tarjetas personalizables** (2 predeterminadas: cuentas y movimientos recientes, configurables desde un botón sutil **Elegir tarjetas**).
- **Movimientos, comisiones, garantías y dictado por voz:** egresos, ingresos y transferencias agrupados por día, **comisión bancaria editable** acorde al tarifario en Venezuela (Pago Móvil P2P/P2C, C2P y transferencia interbancaria desde `Bs. 14,00`), búsqueda, filtros, resumen diario neto, dictado por voz en español (`V`), gestión opcional de **garantía de producto** (`/warranties` con avisos 15 días antes) y adjunto de **comprobantes de pago locales** (compresión en IndexedDB sin coste en nube).
- **Cashea (`/cashea`):** logotipo oficial, control de línea disponible y nivel, pago inicial desde **0 %** (`0 %`, `40 %`, `50 %`, `60 %` o libre), cuotas quincenales cada 14 días, calendario de pagos, recordatorios, abono desde tus cuentas y visibilidad opcional en la barra lateral.
- **Cuentas:** clasificación entre **Nacional (Bs.)** e **Internacional ($)** con logos vectoriales para más de 30 bancos/entidades de Venezuela, 12 plataformas internacionales, efectivo, color editable, inclusión en el saldo total, archivar/restaurar y eliminar.
- **Lista de compras (`/shopping`):** cálculo en tiempo real estilo Rial en divisas o bolívares, presupuesto opcional, carrito por ítems, dictado de productos y registro directo de la compra como egreso.
- **Presupuestos y metas:** límites mensuales por categoría (aviso al 85 % y excedido) y metas de ahorro con abonos, retiros e historial.
- **Deudas y cobros:** registro de lo que debes y lo que te deben, pagos parciales, vencimientos y abono directo en cuentas.
- **Analíticas:** comparación por período, **evolución diaria de bolívares vs. la tasa elegida** (`USD`, `EUR`, `USDT`), flujo semanal/mensual, dona por categoría, evolución del saldo total, mayores egresos e insights automáticos con gráficos SVG/HTML propios.
- **Recurrentes y categorías:** movimientos diarios, semanales, quincenales, mensuales o anuales (automáticos o con recordatorio), logotipo por dominio del servicio y más de 130 iconos vectoriales categorizados.
- **Manual, recorrido y ajustes:** recorrido en tarjetas al entrar por primera vez a Inicio y a cada sección (repetible con `?`), manual con buscador (`/guide`), perfil personal (`nombre`, `correo`, `teléfono`, `fecha de nacimiento`), invitación a amigos, perfiles de Pago Móvil/cuentas en `/settings#datos-pago`, barra lateral contraíble, tema claro/oscuro/sistema, ocultar montos, respaldo JSON, soporte (`/support`) e historial (`/changelog`).

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19, TypeScript 7, Tailwind CSS 4, `lucide-react`, gráficos SVG/HTML propios |
| Build y PWA | Vite 8, `vite-plugin-pwa` 2 (tipografía Manrope local e ilustración WebP offline) |
| Enrutado y estado | React Router 7, contexto propio (`AppProvider`) |
| Fechas y formato | `date-fns` (locale `es`), `Intl.NumberFormat('es-VE')` |
| Nube (opcional) | Supabase Auth + Postgres con RLS (`@supabase/supabase-js`), Google OAuth, Resend SMTP |
| Calidad | Biome (lint + formato), Vitest (unitarios), Playwright (E2E), `tsc` |
| Despliegue | Vercel (CI/CD desde GitHub) |

## Empezar en local

Requisitos: **Node.js 20+** (recomendado 22) y **npm**.

```bash
git clone https://github.com/JavierAsh/marea-finanzas.git
cd marea-finanzas
npm install
npm run dev:local
```

Abre `http://localhost:5173`. Con `npm run dev:local` la app corre en **modo local** sin cuenta ni Supabase; desde la portada pulsa **Empezar** (o entra a `/empezar`). Si ya configuraste `.env` con Supabase, usa `npm run dev`.

```bash
npm run build    # typecheck + build en dist/
npm run preview  # sirve dist/
```

## Configurar Supabase (opcional)

Para habilitar cuentas, acceso con Google y sincronización en la nube:

1. Crea un proyecto en [supabase.com](https://supabase.com) y ejecuta [`supabase/schema.sql`](supabase/schema.sql) en **SQL Editor → New query** (crea la tabla `public.marea_states` con RLS por usuario).
2. Copia `.env.example` a `.env` y completa las credenciales (*Project Overview / API Keys*):

   | Variable | Obligatoria | Descripción |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | No | URL del proyecto (`https://<ref>.supabase.co`). Sin ella corre en modo local. |
   | `VITE_SUPABASE_ANON_KEY` | No | Anon/publishable key pública (la seguridad depende de RLS). |
   | `VITE_FORCE_LOCAL` | No | Con `1` fuerza modo local aunque haya credenciales (útil para E2E). |

3. En **Authentication → URL Configuration**, define **Site URL** (ej. `https://mareafinanzas.vercel.app`) y agrega en **Redirect URLs** tu dominio de producción (`https://tu-app.vercel.app/**`) y `http://localhost:5173/**`.

### Inicio de sesión con Google (OAuth)

1. En [Google Cloud Console](https://console.cloud.google.com/), configura **Google Auth Platform → Branding** (*External*) con el nombre de la app, correo de soporte, página principal, enlaces de privacidad (`/privacidad`) y términos (`/terminos`), y los dominios autorizados (`tu-app.vercel.app` y `<ref>.supabase.co`).
2. En **Clients**, crea un **OAuth client ID** (*Web application*) con:
   - **Authorized redirect URI:** `https://<ref>.supabase.co/auth/v1/callback`
   - **Authorized JavaScript origins:** `https://tu-app.vercel.app` y `http://localhost:5173`
3. En **Audience**, pulsa **Publish app** para pasar de *Testing* a **In production** (con los alcances básicos `openid`, `email` y `profile` no requiere revisión de alcances y funciona para cualquier usuario).
4. En Supabase (*Authentication → Sign In / Providers → Google*), habilita el proveedor y pega el **Client ID** y **Client Secret**.

### Correos transaccionales con Resend y modelo de datos

- **Resend SMTP:** en Supabase (*Authentication → Emails → SMTP Settings*), habilita **Custom SMTP** con `smtp.resend.com` (puerto `465` o `587`), usuario `resend`, tu API key (`re_...`) y un remitente de tu dominio verificado en [Resend](https://resend.com).
- **Datos y caché:** `public.marea_states` guarda un documento JSON por usuario (`user_id`, `data`, `updated_at`) protegido con RLS. El navegador guarda una caché local con prefijo `marea:` (migrando automáticamente claves anteriores `faro:`) y sincroniza los cambios al reconectar.

## Scripts y pruebas

| Comando | Descripción |
| --- | --- |
| `npm run dev` / `npm run dev:local` | Servidor local con Supabase o forzado en modo local. |
| `npm run check` | Ejecuta Biome (`lint`), TypeScript (`typecheck`) y Vitest (`test`). |
| `npm run lint` / `npm run lint:fix` / `npm run format` | Revisión y formato con Biome. |
| `npm run typecheck` | Verificación de tipos (`tsc -b`). |
| `npm test` / `npm run test:watch` | Tests unitarios en `src/lib/*.test.ts`. |
| `npm run build` / `npm run preview` | Compilación de producción en `dist/` y vista previa. |
| `npm run test:e2e` | Suite E2E con Playwright contra un servidor en `:5173`. |
| `npm run dev:sync` / `npm run test:e2e:sync` | Servidor en `:5174` y prueba de sincronización entre dos dispositivos con un Supabase simulado. |

```bash
npm run check && npm run build

# En una terminal:
npm run dev:local -- --port 5173 --strictPort

# En otra terminal (requiere `npx playwright install chromium` o `CHROMIUM_PATH`):
npm run test:e2e
```

La suite E2E ([`scripts/e2e.mjs`](scripts/e2e.mjs)) simula `ve.dolarapi.com` para ser determinista y acepta `BASE_URL`, `SHOT_DIR` y `CHROMIUM_PATH`. El workflow único de [`.github/workflows/ci.yml`](.github/workflows/ci.yml) ejecuta auditoría de producción, `check`, `build`, artefactos PWA, E2E y CodeQL en cada push a `main` y pull request; **Dependabot** mantiene actualizadas las dependencias semanalmente.

## Despliegue y releases

Producción está desplegada en **https://mareafinanzas.vercel.app**:

- **Push a `main`** → despliegue automático a producción en Vercel (`vercel.json` redirige rutas SPA a `index.html`).
- **Ramas y PRs** → despliegues de preview automáticos.
- En Vercel (*Project Settings → Environment Variables*), define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

La versión vive en `package.json` (`1.0.0-beta.3`, SemVer con sufijo `-beta.N`), se inyecta como `__APP_VERSION__` (`src/lib/version.ts`) y se documenta en [`CHANGELOG.md`](CHANGELOG.md). Para publicar un release:

```bash
tag="v$(node -p 'require("./package.json").version')"
git add -A && git commit -m "chore(release): $tag"
git tag -a "$tag" -m "Marea $tag"
git push --follow-tags
gh release create "$tag" --prerelease --generate-notes
```

## Estructura del proyecto

```text
marea-finanzas/
├─ .github/                 Workflow CI, Dependabot y plantillas de issues/PR
├─ docs/screenshot.png        Captura para el README
├─ public/                  Íconos PWA, favicon, costa.webp, marea-social.jpg, _redirects
├─ scripts/e2e.mjs          Suite end-to-end (Playwright)
├─ supabase/schema.sql      Tabla marea_states y políticas RLS
├─ src/
│  ├─ components/           Modales, gráficos SVG/HTML, AppShell y UI base
│  ├─ lib/                  Lógica financiera, tasas, sync nube, storage, tests
│  ├─ pages/                Portada, Legal, Acceso, Onboarding y módulos privados
│  ├─ store/AppProvider.tsx Estado global, acciones CRUD, auth y sincronización
│  ├─ App.tsx               Enrutado público y privado
│  └─ index.css             Tailwind CSS 4 y tokens de tema
├─ CHANGELOG.md             Historial de cambios
├─ CODE_OF_CONDUCT.md       Código de conducta
├─ CONTRIBUTING.md          Guía para contribuir
├─ SECURITY.md              Política de reporte privado de seguridad
├─ LICENSE                  Licencia MIT
├─ .env.example
├─ biome.json
├─ vite.config.ts
└─ vercel.json
```

## Contribuir, seguridad y licencia

- **Contribuir:** consulta [`CONTRIBUTING.md`](CONTRIBUTING.md) (flujo de ramas, Conventional Commits, pruebas y PRs con *squash merge*) y nuestro [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- **Seguridad:** nunca subas `.env`, `.env.local`, `.vercel/` ni claves `service_role`. Para reportar vulnerabilidades en privado sigue [`SECURITY.md`](SECURITY.md).
- **Licencia:** [MIT](LICENSE) © 2026 Javier Nuñez.
