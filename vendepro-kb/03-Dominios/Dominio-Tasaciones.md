# 📐 Dominio: Tasaciones (Appraisals)

El producto estrella de VendéPro. Cada tasación es un documento técnico-comercial que se construye con **bloques estructurados** desde un **template** + variables de la org + datos de la propiedad.

## Pipeline funcional

```
crear tasación → llenar ficha (datos físicos) → cargar comparables (Zonaprop)
              → "Sugerir con IA" completa los 3 precios + justificación ([[API-ai]], 2026-09-09)
              → ajustar bloques → publicar (genera public_slug)
              → generar PDF (CF Browser Rendering) → enviar al cliente
```

## Entidades

### `Appraisal` — `domain/entities/appraisal.ts`
La tasación en sí. Conecta lead, propiedad analizada, template, comparables.

Campos clave:
- Identificación: `id`, `org_id`, `lead_id`, `agent_id`, `public_slug`
- Datos propiedad: `property_address`, `neighborhood`, `city`, `property_type`, `covered_area`, `total_area`, `semi_area`, `weighted_area`
- Análisis: `strengths`, `weaknesses`, `opportunities`, `threats` (SWOT), `publication_analysis`
- Precios: `suggested_price`, `test_price`, `expected_close_price`, `usd_per_m2`
- Contacto: `contact_name/phone/email`
- Bloques JSON: `proposal_json`, `market_situation_json`, `work_conditions_json`, `video_links_json`
- Template moderno: `template_id`, `template_snapshot_json`, `template_synced_at`, `block_overrides_json`
- Estado: `status` (draft|generated|sent)
- Legacy Canva (deprecated, pending DROP): `canva_design_id`, `canva_edit_url`

### `AppraisalTemplate` — `domain/entities/appraisal-template.ts`
Plantilla reutilizable por tipo (casa, depto, terreno, corp, custom). Org puede tener custom o usar sistema (`is_system=1`).

Operaciones: `isGlobal()`, `isSystem()`, `duplicateFor(orgId, newId, newName)` para copy-on-write.

Seeds: 4 system templates en migration `018_appraisal_templates_seed.sql`.

### `AppraisalComparable`
Comparables de Zonaprop dentro de una tasación: dirección, áreas, precio, días en mercado, vistas/día.

### `AppraisalPdf`
PDF cacheado por `content_hash` con `r2_key` + `expires_at`. El hash cubre todo lo que se imprime más `PDF_RENDER_VERSION`: hay que subirla si cambia el diseño impreso (los PDF se regeneran al pedirlos y cuentan en la cuota mensual). Si una request pide PDF con hash idéntico, retorna el cacheado.

### `FichaTasacion` — `domain/entities/ficha-tasacion.ts`
Ficha completa y detallada que llena el agente en la visita: piso, ascensores, antigüedad, condición, ambientes con dimensiones, amenities, expensas, ABL, AySA, etc. (~40 campos).

Se vincula a Appraisal vía `appraisal_id` o vive independiente.

## Tasaciones de alquiler (dic-2026)

Mismo módulo, no uno aparte: `Appraisal` suma `operation_type` (`venta` | `alquiler`), `currency` (`USD` | `ARS`) y `rental_json`. Los defaults reproducen lo anterior, así que **venta no cambia**. No confundir con `api-rentals` (contratos).

**Datos propios** (`AppraisalRentalData`, `domain/value-objects/appraisal-rental-data.ts`): unidad, ambientes, baños, pesos de superficie, días de prueba, día de revisión, índice y frecuencia de ajuste, plazo, honorarios, expensas, mínimo para negociar, textos propios.

**Reglas**
- La matemática la hace el código (`domain/rules/rental-appraisal-math.ts`, con copia en `frontend/src/lib/`), nunca la IA. Honorarios = valor × meses × %.
- El valor por m² es **siempre por m² cubierto**, sin expensas, y no se guarda: se calcula al mostrar.
- Promedio y comparación recién con 3 avisos en la misma moneda. No se convierte de moneda.
- Sin metros cubiertos no hay superficie ponderada.
- Si falta un dato, la fila o tarjeta no sale. Nunca se publica un hueco.
- La respuesta pública lleva sólo el nombre del destinatario, y el mínimo para negociar sólo si el asesor lo activa.
- La matrícula va en la plantilla con el titular adelante ("Nombre · Corredora matriculada N° …"): sale bajo el nombre del asesor sólo si es esa persona.

**Qué se completa solo** (`wizard/rental/use-rental-autofill.ts`, `lib/rental-appraisal-texts.ts`)

| Dato | De dónde sale |
|---|---|
| Plantilla | La de la organización; si no hay, la de sistema |
| Ajuste, plazo, honorarios, días, tareas | `defaults` del bloque `rental_conditions` |
| Metros, ambientes, baños, cochera, expensas, foto | Propiedad del CRM |
| Lo mismo + destinatario | Ficha que completó el propietario, si el lead tiene una |
| Avisos | Links o capturas en lote, leídos con IA ([[API-ai]]) |
| "Por qué este valor", lectura, fuente, destinatario | Redactados por código con los datos; se pueden reescribir |

Ojo: baños, m² cubiertos, cocheras, antigüedad y expensas de `properties` (migración 038) hoy no los carga ninguna pantalla del CRM.

**Plantillas**: `sys-appraisal-alquiler-v1` (migración 067) es genérica, sin cifras de nadie. Los honorarios, métricas y datos de cada inmobiliaria van en su propia plantilla, **nunca en el repo, que es público**.

## Value objects

- `AppraisalBlockType` (`domain/value-objects/appraisal-block-type.ts`)
  - **Estructurales**: cover, proposal_commercial, services_grid, market_stats, funnel_chart, methodology, notary_charts
  - **Dinámicos**: property_data, swot, zone_map, comparables_list, price_projection, work_conditions
  - **Alquiler**: rental_value, rental_strategy, rental_metrics, rental_conditions, numbered_steps. Además cover, property_data, comparables_list y services_grid se dibujan distinto en alquiler.
  - **Web-only**: video_gallery, extra_media, cta_whatsapp, agent_contact_card
- `AppraisalBindingMode` — `system | org-static | org-variable | tasacion | default-override`
- Schemas Zod por tipo en `domain/value-objects/appraisal-block-schemas.ts`

## Tablas D1

Ver [[DB-overview]]:
- `appraisals` (40+ columnas)
- `appraisal_comparables`
- `appraisal_templates` (sistema nuevo)
- `appraisal_pdfs` (cache)
- `tasacion_template_blocks` (legacy, plano)
- `fichas_tasacion`

## Use cases (en `appraisals/`)

- CRUD: `CreateAppraisal`, `GetAppraisals`, `GetAppraisalDetail`, `UpdateAppraisal`, `DeleteAppraisal`
- Comparables: `AddAppraisalComparable`, `RemoveAppraisalComparable`
- PDF: `GenerateAppraisalPdf` (usa CF Browser Rendering)
- Template binding (críticos):
  - `HydrateTemplateBlocks` — fusiona template snapshot + org variables + overrides + datos tasación
  - `SetBlockOverrides` — override puntual de un block en una tasación
  - `SyncTemplateSnapshot` — refresca el snapshot del template (si cambió la plantilla)
- Templates: `ListAppraisalTemplates`, `GetAppraisalTemplate`, `CreateAppraisalTemplate`, `UpdateAppraisalTemplate`, `DuplicateAppraisalTemplate`, `ArchiveAppraisalTemplate`

## Fichas use cases

- `CreateFicha`, `ListFichas`, `GetFicha`, `UpdateFicha`, `DeleteFicha`

## Endpoints

[[API-properties]]:
- `GET/POST/PUT/DELETE /appraisals`
- `POST /appraisals/publish`
- `POST /appraisals/comparables`, `DELETE /appraisals/comparables`
- `POST /appraisals/:id/sync-template`
- `PATCH /appraisals/:id/blocks/:block_id`
- `POST /appraisals/:id/pdf`
- `GET/POST /fichas`

[[API-admin]] (templates):
- `GET/POST/PUT /appraisal-templates`, `GET /:id`, `POST /:id/duplicate`, `DELETE /:id` (archive)

[[API-public]]:
- `GET /public/appraisal/:slug`
- `GET /public/pdf/:orgId/:appraisalId/:filename?token=...`

[[API-ai]]:
- (Edición de bloques de tasación pasa por landings actualmente, pero IA podría extenderse)

## Frontend

- `/tasaciones` — lista
- `/tasaciones/nueva`
- `/tasaciones/[id]` (preview)
- `/tasaciones/[id]/editar` — editor de bloques + variables + preview en vivo
- `/perfil/tasaciones`
- `/configuracion/tasacion` — gestión de templates de la org
- `/configuracion/tasacion/templates/[id]` — editor de template

Tasación pública: `/t/[slug]`.

Editor: ver [[Frontend-editor-tasaciones]] (estructura `components/tasaciones/{editor,renderer,admin,legacy,shared}`).

## Memoria operativa

Según memoria del proyecto: **creación de tasaciones es desktop-first**, **landing pública mobile-first** (contradice la regla genérica). Ver [[Reglas-criticas]].

## Relacionados

- [[Dominio-Leads]] — `appraisals.lead_id`
- [[Dominio-Propiedades]] — la tasación puede convertirse en captación
- [[Dominio-Usuarios-Org]] — `org_variables` se usan en templates
- [[Frontend-editor-tasaciones]]

## Carga exprés (17-dic-2026, rama sin mergear)

`/tasaciones/nueva` abre con **todo en una pantalla**, para venta y alquiler. "Paso a paso" sigue a un clic y comparte lo cargado (`WizardShell`, `wizard/express/`). Acepta `?property_id=`, `?lead_id=` y `?template=`. Editar una tasación guardada usa los pasos de siempre.

- **Comparables propios**: `GET /appraisals/crm-comparables` une `sold_properties` con las propiedades del CRM en etapa `vendida` y las ordena en `domain/rules/crm-comparables.ts` (barrio, superficie, ambientes, fecha; descarta otro tipo y más de 50% de diferencia de metros). En alquiler, propiedades publicadas, reservadas o alquiladas. Siempre por `org_id`.
- **Cierre real sólo con dato cargado**: sale de `properties.sold_price` / `sold_date`. Una vendida sin precio de venta entra como publicación. Antes se usaba el precio publicado como cierre y `updated_at` como fecha.
- **Dirección aproximada** en el informe ("Calle al 2500"): la altura exacta de una operación ajena no se publica.
- **Links juntos** (`shared/ListingIntake.tsx`): portales y `/propiedades/<id>` de este CRM en la misma caja. El link interno no se guarda.
- **Precios**: USD/m², mediana y valor base los calcula el código (`lib/sale-appraisal-math.ts`, misma regla que `suggest-appraisal-pricing.ts`). Si la IA no responde, se propone sólo el valor sugerido.
- **FODA**: `POST /draft-appraisal-swot` (api-ai) redacta desde las notas de la visita. No pisa lo que escribió el asesor y descarta ítems con huecos.
- **Publicar** queda frenado si falta dirección, precio sugerido o datos en un comparable.

Las plantillas de venta anteriores siguen con sus límites (indicadores sin valor con guiones, misma lista en "publicados" y "vendidos", comparables sin foto): no se tocaron para no cambiar informes ya enviados. El diseño para imprimir los resuelve.

## Informe de venta para imprimir (17-dic-2026, rama sin mergear)

Dos plantillas de sistema (migración 068), genéricas y sin cifras. "Una hoja" se sacó como plantilla el 21-dic-2026 por pedido de Gastón; el diseño (`layout: 'sheet'` en la portada) sigue en el código:

| Plantilla | Uso | Páginas |
|---|---|---|
| `sys-appraisal-venta-completa-v1` | Reunión con el propietario; el precio va casi al final | hasta 12, más si hay muchos comparables |
| `sys-appraisal-venta-directa-v1` | WhatsApp o mail; empieza por el precio | 6 |

- **Se activa por bloque** con `data.layout`: `report` (hojas A4) o `sheet` (todo en una hoja). Son los mismos tipos de bloque de siempre. Sin `layout`, el bloque se dibuja como antes. Despacho en `renderer/blocks/sale/index.tsx`; cuentas en `lib/sale-report.ts`.
- **Una página sin datos no sale** (`block-completeness.ts`): mercado, vistas, historia, zona y honorarios dependen de lo que cargue cada inmobiliaria en su copia.
- **Cierre**: una venta sin precio de cierre dice "Cierre no informado" y no entra en la mediana de vendidas. Medianas y promedios, desde 2 casos.
- **Zona**: los USD/m² del portal no se comparan con los de la propiedad, porque el portal divide por metros totales y la tasación por ponderados.
- **Asesor**: aparece en estos informes. En las ventas con diseño anterior sigue sin aparecer.
- **Plantillas anteriores ocultas** (21-dic-2026): la 068 pone `active = 0` a Casa, Departamento, Terreno, Corporativo, Light y Demo. No se borran: las tasaciones guardan su copia. Para volver a ofrecer una, `active = 1` (no hay botón).
- **Sin duplicados al elegir**: si la inmobiliaria tiene una copia (`parent_template_id`), la de sistema no aparece en los selectores (`withoutReplacedSystem`); en Configuración → Plantillas se ven las dos.
- **Modelo**: queda elegida la última que usó la persona; si no, la primera propia (Completa); si no, la primera de sistema.
- **Carga exprés**: con estas plantillas suma foto de portada y, si la plantilla tiene `zone_map`, los valores de la zona.

## Extensión de Chrome "Sumar a la tasación" (21-dic-2026, rama sin mergear)

Carpeta `vendepro-extension/` (Manifest V3, sin build). Resuelve que los portales bloquean la lectura desde el worker: el aviso se abre en el Chrome del usuario.

- **Circuito**: la caja de links (`ListingIntake`) pregunta por `postMessage` si la extensión está (`shared/listing-extension.ts`). Si está, `bridge.js` pasa el pedido a `background.js`, que abre el aviso en una pestaña de fondo, lee texto, datos estructurados y foto (`og:image`), y la cierra. La página manda eso a `POST /extract-comparable-url` como `pageText` y `pageImageUrl`, y el caso de uso no baja la página.
- **Sin extensión** todo sigue como antes (lo baja el worker; si bloquea, captura).
- **Lista de portales**: la misma del backend, repetida en `manifest.json` y `background.js`. Un test de core falla si dejan de coincidir. El backend la valida igual aunque el texto venga de la extensión.
- **Verificación del portal**: si la página trae menos de 400 caracteres, la pestaña pasa adelante y se esperan 30 s a que la persona la resuelva. Un 403/429 o 404/410 se informa sin pasar por la IA.
- **Instalación**: manual ("Cargar descomprimida"), ver `vendepro-extension/README.md`. No está en la Chrome Web Store.
- **No cubre**: el wizard de reportes (`reportes/nuevo`), que llama al endpoint por su cuenta; celular; captura de pantalla del aviso.
- **Probado** (Chrome 159, perfil temporal): Zonaprop devuelve aviso y foto en ~5 s; Argenprop pidió verificación en ese perfil.

## Validaciones del formulario "Nueva tasación" (28-dic-2026, rama `claude/tasaciones-validaciones-formulario`)

Correcciones tras una prueba de la pantalla. Sin migración.

- **Números imposibles** (`lib/appraisal-validation.ts` + `domain/rules/appraisal-numbers.ts`): metros y precios negativos, y cubierta + semicubierta mayor que el total, se marcan junto al campo y bloquean guardar y publicar en las dos cargas. El backend repite la regla en crear, editar y comparables. Al editar, la coherencia de metros sólo se revisa si el cambio toca los metros: una tasación vieja con metros raros se puede seguir editando en lo demás.
- **Cada operación guarda lo suyo** (`use-wizard-form.ts`, `byOperation`): comparables, precios, moneda y plantilla son de venta o de alquiler. Al cambiar se guardan aparte y vuelven al volver; la propiedad y el FODA se comparten. Antes los comparables se borraban y el precio de venta en USD pasaba como alquiler en pesos.
- **USD/m²**: sigue al precio y a los metros (antes sólo al precio). Con datos inválidos queda vacío. Si el asesor escribe el suyo (`usd_per_m2_manual`), no se pisa; si lo borra, vuelve la cuenta.
- **Vendidas del CRM**: la lista de venta sólo trae operaciones cerradas. Sin precio de cierre cargado se muestra "Vendida · sin cierre cargado" y entra como `kind: 'venta'` con el cierre vacío (el informe dice "cierre no informado"); vale por su precio publicado.
- **FODA**: avisa qué cuadro quedó sin completar y por qué. El caso de uso descarta ítems que afirman algo del mercado o la zona (demanda, valorización, oferta, seguridad…) si las notas no lo dicen (`claimsBeyondNotes`).
- **Plantillas**: dos con el mismo nombre se distinguen por fecha de creación; una sin bloques dice "vacía" y nunca queda elegida sola. Antes de publicar se avisa si la plantilla está vacía, si no tiene `comparables_list` o si falta el logo de la inmobiliaria.
- **Informe básico** (`legacy/PublicAppraisalShell.tsx`, el que sale con una plantilla sin bloques): leía `data.comparables` y `data.branding`, que la API pública no manda (manda `appraisal.comparables` y `org`). Salía sin comparables y con "Inmobiliaria" en vez del nombre.
- **Barra de pasos** (`ui/StepIndicator`): las líneas de unión se achican antes de desbordar.
