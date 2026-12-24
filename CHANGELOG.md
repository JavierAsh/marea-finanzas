# Changelog

Todos los cambios notables de Marea se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado usa [Semantic Versioning](https://semver.org/lang/es/). Durante la fase beta las versiones llevan el sufijo `-beta.N` (por ejemplo `1.0.0-beta.3`).

## [Unreleased]

### Corregido

- **Dos dispositivos ya no se borran movimientos entre sí:** antes cada guardado reemplazaba el documento completo en la nube, así que un teléfono con datos viejos podía eliminar lo registrado en la laptop. Ahora la nube solo acepta un guardado si nadie la cambió desde la última lectura; si cambió, Marea combina ambos lados (`src/lib/sync.ts`). Si los dos editaron el mismo dato, gana el cambio más reciente.
- Al volver a la app o recuperar la conexión se cargan los cambios hechos en otros dispositivos, sin tener que recargar.
- Los cambios hechos sin conexión se combinan con los de otros dispositivos, también si cierras la app antes de reconectar.
- Un cobro o pago recurrente automático ya no se registra dos veces si se procesa en dos dispositivos.

## [1.0.0-beta.3] - 2026-12-17

### Añadido

- **Comisión bancaria editable en egresos y transferencias (`src/lib/commissions.ts`, `TransactionModal`):** al registrar o editar un egreso o transferencia puedes activar el cálculo de comisión acorde al tarifario vigente en Venezuela (Pago Móvil P2P `0,30 %`, Pago Móvil P2C `1,50 %`, C2P `2,00 %`, transferencia interbancaria `0,40 %` con mínimo automático de `Bs. 14,00`, mismo banco `0 %` o monto libre editable) con desglose en el historial y reflejo directo en saldos, presupuestos y analíticas.

- **Tarjetas configurables en Inicio:** la tarjeta principal de **Saldo total** y balance del mes permanece fija y el usuario elige con un botón sutil **Elegir tarjetas** (modal) qué bloques mostrar (2 predeterminadas: *Mis cuentas* y *Movimientos recientes*).
- **Ajustes completos e Invita a tus amigos:** barra de atajos rápidos, datos personales ampliados (`correo`, `teléfono` y `fecha de nacimiento` con selector de año/mes en `DatePicker`) y sección para invitar amigos por enlace, WhatsApp o menú nativo de compartir.
- **Control de pagos en Cashea (`/cashea`):** logotipo oficial de Cashea, gestión de línea y nivel, inicial desde **0 %** (`0 %`, `40 %`, `50 %`, `60 %` o monto libre), cuotas cada 14 días sin tiendas fijas sugeridas, calendario cronológico, alertas en Recordatorios, abono desde cuentas y opción de mostrar u ocultar Cashea en la barra lateral.
- **Botón Calculadora de conversión y datos de pago:** acceso en botón compacto desde Inicio (y desde la fila superior) que abre un modal de conversión restringido exclusivamente entre monedas internacionales y bolívares (`VES`), con métodos de pago (Pago Móvil, banco, cédula, teléfono, Zelle/billetera) desde `/settings#datos-pago` y botones **Copiar** y **Compartir**.
- **Selector de tasa en la fila superior:** menú desplegable en la barra superior para escoger qué conversión entre divisa internacional y bolívares mostrar (`1 USD → Bs.`, `1 EUR → Bs.`, `1 USDT → Bs.` o inversa desde `Bs.`).
- **Comparativa diaria en bolívares (`/analytics`):** gráfica de líneas con histórico diario de tasas (`rateHistory`) para comparar la evolución del dinero en Bs. frente a la tasa elegida.
- **Gestión de garantías de productos (`/warranties`) y término «Egreso»:** al crear o editar un egreso puedes activar el seguimiento de garantía (meses, vencimiento, tienda y factura/serial) con alertas 15 días antes de vencer.
- **Comprobantes locales (`$0` en nube):** adjunta capturas o fotos comprimidas por navegador (`src/lib/receipts.ts` en IndexedDB, sin subir archivos binarios a Supabase).
- **Guía interactiva estilo Rial y Manual (`/guide`):** recorrido con fondo oscurecido que resalta cada elemento real de la pantalla al entrar por primera vez a Inicio o a cualquier sección, repetible con el botón `?` arriba, junto al manual completo con buscador.
- **Dictado por voz en español (`src/lib/voice.ts`):** modal de dictado rápido desde la barra superior (atajo `V`), micrófono integrado en el modal de movimientos y dictado de productos en Lista de compras, con soporte para números en palabras, detección de cuentas/categorías y conversión automática cuando dictas en USD sobre cuentas en bolívares.
- Cuentas nacionales e internacionales (`Nacional (Bs.)` / `Internacional ($)`) con logos adaptados para 30 bancos y billeteras de Venezuela, 12 plataformas internacionales (`Airtm`, `BofA`, `Binance`, `Facebank`, `Kontigo`, `Meru`, `OKX`, `PayPal`, `Revolut`, `Wally`, `Wise`, `Zinli`) y efectivo, con color editable y USD por defecto en cuentas internacionales.
- Lista de compras estilo Rial (`/shopping`) con múltiples listas, moneda, presupuesto opcional, cantidades, unidades, subtotal en tiempo real en Bs./USD y registro directo de los ítems en el carrito como gasto.
- Logotipo por dominio web en pagos recurrentes (`cantv.com.ve`, `netflix.com`, etc.) con respaldo en su icono de categoría.
- Más de 130 iconos vectoriales categorizados (`src/lib/icons.ts`) y 10 nuevas categorías predeterminadas de gastos e ingresos.
- Selectores (`Select`) y calendario (`DatePicker`) personalizados integrados al tema claro y oscuro de Marea.
- Páginas integradas de **Novedades** (`/changelog`) y **Soporte** (`/support`) con preguntas frecuentes y diagnóstico técnico copiable.
- Portada pública con una demostración interactiva y preguntas frecuentes. Las rutas `/acceso` y `/registro` llevan directamente a los formularios. En modo local, `/empezar` abre la configuración inicial. Quienes ya tienen sesión o datos locales entran directamente a Inicio.
- Páginas públicas de política de privacidad (`/privacidad`) y términos de servicio (`/terminos`).
- Selector de tasa en Inicio (`USD`, `EUR` y `USDT`) con iconos vectoriales adaptados, visualización de la tasa del día y actualización automática también para `USDT` (paralelo) y `EUR` (BCV) desde `ve.dolarapi.com`.
- Biblioteca propia de más de 80 iconos vectoriales categorizados en reemplazo de los emojis del sistema en categorías, metas, analíticas, portada y navegación, manteniendo compatibilidad con datos guardados previos.
- Resumen diario de ingresos menos gastos en Movimientos, según los filtros activos y sin contar transferencias entre cuentas.
- Control para ocultar montos desde Ajustes y confirmación antes de eliminar una moneda.
- Pruebas de privacidad en listas, gráficos y recordatorios, de navegación móvil y de acceso a los gráficos con teclado.

### Cambiado

- **Paridad internacional y bolívares flexibles (`src/lib/utils.ts`, `src/lib/rates.ts`):** `USD` y `USDT` valen lo mismo (`$1`) entre cuentas internacionales (`1 USD = 1 USDT`), mientras los bolívares (`VES`) se adaptan a la tasa oficial (BCV) o paralelo (`USDT_VES`) elegida en Inicio, Analíticas y calculadora.
- Se cambia la etiqueta **Gasto** / **Gastos** por **Egreso** / **Egresos** en formularios de movimientos, dictado por voz, resúmenes y vistas principales.
- **Menú móvil «Más» rediseñado (`AppShell`):** panel inferior tipo lanzador en 2 columnas adaptado al pulgar con cabecera de perfil/sincronización, acciones rápidas (*Dictar*, *Calculadora* y *Ocultar montos*), insignia en vivo de cuotas Cashea, resaltado de ruta activa (`aria-current="page"`) y enlaces directos a *Categorías*, *Ajustes*, *Invitar amigos*, *Manual*, *Novedades* y *Soporte* visibles sin desplazamiento en móvil.
- **Barra lateral y navegación (`AppShell`, `src/lib/nav.ts`):** agrupación clara en *Principal*, *Control y metas*, *Configuración* y *Ayuda*, logotipo de Cashea integrado, visibilidad opcional de Cashea en el menú, modo compacto contraíble en escritorio e indicador visual de pestaña activa en la barra inferior móvil (`MobileNav`).
- El logotipo de Marea sobre los paneles azules de portada, acceso y bienvenida se integra directamente sin recuadro ni borde exterior.
- Actualización automática de tasas (USD/EUR BCV y USDT paralelo) cada 4 horas desde `ve.dolarapi.com`, con referencia `1 moneda ≈ Bs.` en Ajustes y desbloqueo inmediato si `USDT` seguía en `1,00`.
- Barra superior (`Topbar`) y barra móvil (`MobileNav`) opacas en PWA iOS para eliminar el difuminado bajo la barra de estado, cierre automático de «Más» al cambiar de ruta y filtros móviles mejor ajustados.
- Se reemplaza el término «Patrimonio neto» por **«Saldo total»** en Inicio, Cuentas, Analíticas, portada y modales.
- La aplicación pasa a llamarse **Marea**, con nuevo ícono de olas, textos, metadatos PWA, documentación y URLs de GitHub/Vercel actualizados. La tabla de Supabase se renombra a `marea_states` conservando los datos existentes, y las claves de `localStorage` se migran automáticamente de `faro:` a `marea:`.
- Nueva identidad azul con una M en forma de ola, íconos para la app instalada y una ilustración de la costa que también se guarda para el uso sin conexión.
- Rediseño del acceso, la bienvenida y las diez secciones de Marea en los temas claro y oscuro. Inicio destaca el patrimonio, las cuentas y el balance mensual. La navegación móvil deja a mano el registro de movimientos.
- Los diálogos conservan el foco dentro del formulario, muestran los avisos de validación en pantalla y devuelven el foco al cerrar. Los selectores admiten las flechas del teclado.

### Corregido

- **Apertura estable de modales, selectores y guía en PWA móvil (`Modal`, `Select`, `DatePicker`, `SpotlightTour`):** eliminados los saltos iniciales arriba/abajo al abrir hojas inferiores, listas desplegables hacia arriba, calendario y la guía interactiva en iPhone/webapps instaladas, con adaptación al teclado virtual (`visualViewport`) y márgenes seguros (`safe-area-inset`).
- **UI/UX y accesibilidad móvil WCAG 2.2 (`320 px` – `375 px`):** títulos completos en `Topbar` con franja no fija para tasa visible arriba, áreas táctiles ampliadas (`≥ 40–44 px` en cabecera, menú «Más», interruptores `Toggle`, pestañas `Segmented`, `Cashea`, `Lista de compras` e `Inicio`), trampa de foco `Tab` en `Modal`, control deslizable accesible en gráfica `Bolívares vs. tasa`, jerarquía continua de encabezados (`h1 → h2`) en Cashea/Garantías/Lista de compras y cero desborde horizontal a `320 px`.
- Los botones de porcentaje de inicial en Cashea (`0 %`, `40 %`, `50 %`, `60 %`) ya se pueden pulsar aunque el total esté vacío, y la caja de estado local en la barra lateral ya no usa un botón deshabilitado.
- El botón `?` en la barra superior y «Iniciar recorrido» abren nuevamente el recorrido en tarjetas en cualquier vista (incluido Inicio).
- El logotipo sobre fondo azul en la portada y en las pantallas de acceso/bienvenida ya no muestra huecos ni doble borde en las esquinas redondeadas.
- El patrimonio neto excluye las cuentas archivadas y las marcadas para quedar fuera del cálculo.
- Al ocultar montos, las cifras también se ocultan en los avisos, las analíticas y las etiquetas accesibles de los gráficos.
- Los recordatorios usan la fecha de consulta y distinguen un presupuesto al límite de uno excedido.

## [1.0.0-beta.2] - 2026-12-16

### Añadido

- Inicio de sesión con **Google (OAuth)** en la pantalla de acceso, con manejo de errores de callback y documentación para configurar el proveedor en Supabase.
- Documentación para usar **Resend** como SMTP de Supabase Auth (confirmación y recuperación de correo).
- Calidad: **Biome** para lint/formato, **Vitest** con 24 tests unitarios de utilidades y lógica financiera, y scripts `lint`, `test`, `check`.
- El CI ahora ejecuta lint, tests unitarios, typecheck, build, auditoría de dependencias de producción, E2E y CodeQL.
- Gráficos SVG/HTML propios para flujo de caja, dona por categoría y evolución del patrimonio, con tooltips accesibles.
- Repositorio open source: `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `AGENTS.md`, plantillas de issues/PR, Dependabot y workflow único de CI.
- El repositorio de GitHub está conectado a Vercel: cada push a `main` despliega automáticamente en producción.

### Cambiado

- Stack actualizado a las últimas versiones: React 19.3, TypeScript 7, Vite 8, Tailwind CSS 4.3, React Router 7.18, Supabase JS 2.120, lucide-react 1.92, date-fns 4.4, `vite-plugin-pwa` 2, `@vitejs/plugin-react` 6 y `@types/node` 26; CI con Node 22.
- Rendimiento móvil: se eliminó Recharts (chunk de ~470 KB / 132 KB gzip) por gráficos propios de ~7 KB / 2.7 KB gzip; el precaché PWA bajó de ~1.44 MB a ~956 KB; se cargan solo los subsets latin/latin-ext de Manrope y los vendors se separan en chunks (`react`, `supabase`, `dates`).
- La gestión del foco de los modales pasa a `Modal` de forma programática (sin `autoFocus`), mejorando la accesibilidad.
- Las pruebas E2E simulan respuestas fijas de `ve.dolarapi.com` para ser deterministas e independientes de la tasa BCV en vivo.
- CI unificado en `.github/workflows/ci.yml` con caché de npm, concurrencia, timeouts, permisos mínimos y capturas de E2E como artefacto si falla.
- Repositorio simplificado: se eliminaron archivos de comunidad y tooling innecesarios; la configuración local de agentes y skills (`.opencode/`, `.agents/`) queda fuera de Git para mantener limpio y seguro el proyecto público.

### Eliminado

- Dependencia `recharts` y sus componentes asociados.

## [1.0.0-beta.1] - 2026-12-15

Primera versión pública en fase beta.

### Añadido

- **Inicio:** patrimonio neto, resumen mensual, cuentas, flujo de 6 meses, gastos por categoría, presupuestos, movimientos recientes, próximos vencimientos y recordatorios.
- **Movimientos:** gastos, ingresos y transferencias con conversión automática entre monedas; búsqueda, filtros por tipo/cuenta/categoría/fechas, edición y eliminación.
- **Cuentas multidivisa:** bancos, efectivo, billeteras digitales, ahorros, tarjetas de crédito, inversiones y cripto; archivar/restaurar y eliminar.
- **Presupuestos mensuales** por categoría con alertas al 85 % y estado de excedido.
- **Metas de ahorro** con fecha límite, abonos, retiros e historial.
- **Deudas y cobros** (`Me deben` / `Debo`) con pagos parciales y registro opcional del movimiento en una cuenta.
- **Analíticas:** comparación contra el período anterior, ingresos vs. gastos por semana/mes, dona por categoría, evolución del patrimonio, mayores gastos e insights automáticos.
- **Recurrentes:** registro automático al abrir la app o manual con recordatorio.
- **Categorías personalizables**, tema claro/oscuro/sistema, ocultar saldos, moneda base configurable y monedas personalizadas.
- **Tasas de cambio** editables y actualización automática de la tasa oficial BCV (VES/EUR) desde `ve.dolarapi.com`.
- **Ajustes y datos:** perfil, exportar/importar respaldo JSON, datos de ejemplo, reinicio total y sincronización con Supabase.
- **PWA instalable** con service worker y funcionamiento offline en modo local.
- **Supabase:** autenticación por correo, tabla `public.marea_states` con RLS por usuario, sincronización automática y recuperación de cambios hechos sin conexión.
- **Despliegue:** Vercel con variables de entorno y despliegue automático en cada push a `main`.

### Versionado

- La versión se define en `package.json` y se inyecta en la app al compilar mediante `__APP_VERSION__`.
- La versión y el canal (`Beta` / `Estable`) se muestran en la pantalla de acceso, el onboarding, la barra lateral y Ajustes.
- Se añade este `CHANGELOG.md` y se publica la primera etiqueta `v1.0.0-beta.1` como prerelease en GitHub.

[Unreleased]: https://github.com/JavierAsh/marea-finanzas/compare/v1.0.0-beta.3...HEAD
[1.0.0-beta.3]: https://github.com/JavierAsh/marea-finanzas/compare/v1.0.0-beta.2...v1.0.0-beta.3
[1.0.0-beta.2]: https://github.com/JavierAsh/marea-finanzas/releases/tag/v1.0.0-beta.2
[1.0.0-beta.1]: https://github.com/JavierAsh/marea-finanzas/releases/tag/v1.0.0-beta.1
