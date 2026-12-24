# 🎯 Dominio: Leads

El **lead** es el prospecto que entra al pipeline comercial. Es la entidad más importante del CRM.

## Pipeline

```
nuevo → asignado → contactado → calificado → en_tasacion → presentada → seguimiento → captado
                                                                                      ↘ perdido
```

(9 stages, definidos en `domain/value-objects/lead-stage.ts` con transiciones validadas.)

> La etapa `perdido` se muestra en la UI del pipeline vendedor como
> **"No captado"**, y `finalizado` como **"Vendido"**. Las claves no cambian.
> Un no captado sale del pipeline pero queda con recontacto agendado a los 30 y
> 120 días. Detalle completo en [[Estados]] §1 y §1.1.

## Entidad

- **`Lead`** (`packages/core/src/domain/entities/lead.ts`)

Campos principales:
- Identificación: `id`, `org_id`, `full_name`, `phone`, `email`
- Origen: `source` (otro|zonaprop|argenprop|mercadolibre|instagram|facebook|google|referido|cartel|telefono|manual), `source_detail`
- Interés: `property_address`, `neighborhood`, `property_type`, `operation` (venta|alquiler|alquiler_temporal|tasacion|otro)
- Estado: `stage`, `assigned_to`, `contact_id`
- Negocio: `notes`, `estimated_value`, `budget`, `timing`, `personas_trabajo`, `mascotas`
- Workflow: `next_step`, `next_step_date`, `lost_reason`, `first_contact_at`
- Timestamps: `created_at`, `updated_at`

Métodos: `advanceStage(newStage)`, `update(data)`, `getUrgency()`, `getChecklistScore()`, `getChecklist()`, `needsFollowupEvent()`.

## Reglas de negocio (`domain/rules/lead-rules.ts`)

- `getLeadUrgency(lead)` → ok | warning | danger | lost
  - Lead nuevo sin contactar en **24h** → `danger`
  - Sin updates en **7 días** → `danger`
  - Sin updates en **3 días** → `warning`
- `getLeadChecklist(lead)` → estado de {contacto, necesidad, operacion, presupuesto, zona, proxima_accion}
- `getLeadChecklistScore(lead)` → 0-100
- `computeLeadFunnel(stageBreakdown, totalLeads)` → estadísticas para dashboard
- `computeConversionRate(...)` → % captados

## Tabla D1

`leads` (ver [[DB-overview]]):
- 24 columnas
- Índices: `(org_id, stage)`, `assigned_to`, `created_at`
- FKs: `assigned_to → users(id)`, `contact_id → contacts(id)`
- M:N con tags vía `lead_tags`
- `meta_lead_id` (migración 065): ID de Meta Lead Ads si el lead entró por un formulario de Facebook/Instagram. Índice único parcial `(org_id, meta_lead_id)`.

## Use cases

En `packages/core/src/application/use-cases/leads/`:
- `CreateLeadUseCase` — sin contacto
- `CreateLeadWithContactUseCase` — crea Lead + Contact en una transacción (usado por POST /leads y por captura pública)
- `GetLeadsUseCase` — filtros stage / agent / search
- `UpdateLeadUseCase`
- `DeleteLeadUseCase`
- `AdvanceLeadStageUseCase` — valida transición + loguea en `stage_history` + dispara marketing event

## Delegación a un agente (22-sep-2026)

`POST /leads/assign` (`AssignLeadUseCase`) — delegar es distinto de editar
`assigned_to` con el `PUT /leads` genérico: tiene permisos propios, avisa y
deja constancia.

- **Permisos**: admin/owner/supervisor reparten cualquier lead; un agente sólo
  puede pasar uno que ya tenga asignado (`canSeeAll` de `role-rules`).
- **Ver y editar** (15-oct-2026): el agente sólo ve y toca sus leads, en el
  servidor; el `PUT /leads` le ignora `assigned_to`. Ver [[Dominio-Usuarios-Org]].
- **Aviso**: notificación in-app `kind='lead_assigned'` (la tabla ya tenía ese
  kind desde la migración 007) + email al agente con el link al lead, si la org
  tiene remitente configurado y el worker tiene `RESEND_API_KEY`. Los dos avisos
  son best-effort: si fallan, el lead queda delegado igual y la respuesta lo
  dice (`notified`, `emailed`, `emailSkipped`).
- **Constancia**: una `activity` de tipo `admin` sobre el lead ("Delegó el lead
  a X"), para que la ficha muestre por qué cambió de dueño. No hay tabla de
  auditoría: se eligió no sumar migración.
- **Automatizaciones**: la ruta emite el trigger `lead.assigned`, que estaba en
  el catálogo desde la migración 043 sin que ningún worker lo disparara.
- UI: botón "Delegar" en `/leads/[id]` → `components/leads/DelegateLeadModal`
  (agente + instrucción opcional que viaja en el aviso).
- Se arregló de paso la campana (`NotificationBell`): pegaba a `api-crm` cuando
  el endpoint vive en `api-admin` y esperaba `{notifications}` en vez de un
  array, así que nunca mostró nada.

Sin migración. Hay que deployar **api-crm**.

## Lead comprador → responsable de la propiedad (24-dic-2026)

Cada consulta de portal que trae el sync de KiteProp crea (o alimenta) un lead
comprador. Desde esta fecha el lead nuevo se asigna a **quien se encarga de la
propiedad consultada**, no al agente que KiteProp le puso al contacto.

**De dónde sale el responsable** (`resolvePropertyResponsable` en
`sync-kiteprop-contacts.ts`), en orden:

1. Propiedad ya vinculada a una local (`property_links`): vale el
   `properties.agent_id` de VendéPro — se corrige desde la ficha de la propiedad.
   Sólo si es confiable: el aviso está en la planilla, o la propiedad se cargó a
   mano acá (`source != 'kiteprop'`). Una importada sola de KiteProp y fuera de la
   planilla tiene un agente adivinado en su momento y no cuenta.
2. Todavía no vinculada: la planilla (`config_json.property_agent_map`, id de
   aviso KiteProp → usuario) o la captación propia que coincide por dirección.
3. Sin responsable conocido: la regla anterior (agente del contacto en KiteProp →
   agente del aviso → primer admin).

Sólo usuarios activos de la org; un responsable borrado cae al paso 3.

**La planilla** se carga en Configuración → Conexiones → KiteProp, tarjeta
"Responsables de propiedades" (`components/settings/PropertyResponsablesCard`):
se pegan las celdas de la hoja o se sube el Excel/CSV. Columnas que importan:
`property_id` y `responsable` (nombre de pila). `PUT
/integrations/kiteprop/property-responsables` (`ImportPropertyResponsablesUseCase`,
sólo admin):

- Lee el texto (`parseResponsablesSheet` en `domain/rules/property-responsables.ts`);
  un ID repetido toma la última fila con responsable.
- Reconoce a cada persona por nombre completo → nombre de pila → email
  (`matchResponsable`); con dos candidatos no adivina. Los nombres que no reconoce
  vuelven en `unmatched` y se resuelven a mano en la tarjeta; la elección queda en
  `config_json.responsable_name_map` para las próximas cargas.
- Reemplaza el mapa completo (la planilla manda) y le pone el responsable a las
  propiedades que ya existen en VendéPro.
- Reacomoda los leads compradores que siguen en `nuevo` hacia el responsable de la
  **primera** propiedad por la que consultaron. Los que ya están en gestión no se tocan.

**Decisiones de producto (Gastón, 24-dic-2026)**:
- Si la persona ya tiene un lead comprador abierto con otro agente, **queda con
  quien la atiende**: la propiedad nueva se suma al lead y ni el lead ni el
  contacto cambian de agente.
- "Re-procesar consultas" (enrich) respeta lo mismo: hacia el responsable de la
  propiedad sólo mueve leads en `nuevo`.
- No hay avisos nuevos: las notificaciones van por Automatizaciones.
- Es la excepción acotada a "el reparto es manual": aplica sólo a consultas por
  una propiedad con responsable conocido. Meta Lead Ads, landings y API siguen
  entrando al dueño / sin asignar.

Sin migración (todo vive en `org_integrations.config_json`). Hay que deployar
**api-crm** y el frontend.

## WhatsApp con mensaje editable y link del aviso (24-dic-2026)

El botón de WhatsApp del CRM (`WhatsAppButton` con `templateContext`) abre siempre
un cuadro de mensaje (`ui/WhatsAppTemplatePicker`):

1. Se elige uno de los mensajes predeterminados de la org (tabla
   `whatsapp_templates`, migración 048; se editan en Configuración → WhatsApp,
   sólo admin/owner). Queda escrito con las variables ya reemplazadas.
2. El texto es **editable** antes de mandarlo, o se escribe uno propio (el cuadro
   funciona aunque la org no tenga mensajes cargados).
3. "Abrir WhatsApp" abre el chat con el texto: **WhatsApp Web** en computadora
   (`web.whatsapp.com/send`), la app en el celular (`wa.me`). Helper
   `whatsappChatUrl` en `lib/whatsapp-templates.ts`.

Sin `templateContext` (landings, portales públicos, botones con `message` fijo) el
botón sigue siendo el link directo de siempre.

**Variable `{{link}}`**: el link del aviso de la propiedad, columna
`properties.listing_url` (migración 069). Se carga en la ficha de la propiedad
("Link del aviso"); el sync de KiteProp lo completa sólo si el aviso trae una URL
(KiteProp no documenta el campo: se prueban `public_url`, `web_url`, `url`,
`permalink`, `link`, `share_url`). Si la propiedad no lo tiene, el cuadro lo avisa.
La migración 069 siembra además el mensaje "Consulta por propiedad", que usa el link.

**De dónde sale la propiedad del mensaje** (`leadWhatsAppContext`):
- Lead comprador en el listado y en el encabezado de la ficha: su **última**
  propiedad de interés no descartada. `GET /leads` agrega
  `interest_property_address` / `interest_property_link` a los compradores
  (`findLatestPropertyByLead`).
- Fila de "Propiedades de interés" del lead: WhatsApp **por esa propiedad**.
- Pestaña Interesados de una propiedad: la propiedad que se está mirando.
- Lead vendedor: su `property_address`, sin link.

Las consultas que leen `listing_url` reintentan sin la columna si la base todavía
no tiene la 069, y `PropertyRepository.update` guarda el resto si falta. Hay que
aplicar la **migración 069** y deployar **api-crm**, **api-properties** y el frontend.

## Endpoints

[[API-crm]]:
- `GET/POST/PUT/DELETE /leads`
- `POST /leads/assign` — delegar a otro agente (ver arriba)
- `POST /leads/stage`
- `PUT /integrations/kiteprop/property-responsables` — carga la planilla de responsables (ver arriba)
- `GET /stage-history?entity_type=lead&entity_id=...`

Captura pública: `POST /public/leads` en [[API-public]] (con `X-API-Key`).

## Formularios de Meta Lead Ads (19-oct-2026)

Los leads de los formularios instantáneos de Facebook/Instagram entran solos por el webhook
`leadgen`, en el **mismo** endpoint que la bandeja de Meta (`POST /public/inbox/meta` de [[API-public]],
firma `X-Hub-Signature-256`). Llegan en `entry[].changes[]` con sólo IDs; los datos se piden con
`GET /{leadgen_id}` usando el page access token de la org (`org_integrations`, provider `instagram`).

- Use case `IngestMetaLeadUseCase` (`core/.../use-cases/meta-leads/`), port `MetaLeadAdsGateway`,
  adapter `MetaLeadAdsHttp` (pide campaña y anuncio; si el token no tiene `ads_read`, reintenta sin eso).
- Dedup por `meta_lead_id` (Meta reintenta el webhook).
- Dueño = quien conectó la página (`config_json.lead_owner_id`); si no hay o ya no está activo, el primer admin. Etapa `nuevo` — el reparto sigue siendo manual.
- `source` = `facebook` | `instagram` según `platform`; `source_detail` = nombre de la campaña (la clave con
  la que [[Dominio-Marketing]] cruza gasto y leads); las preguntas propias del formulario van a `notes`.
- Dispara `lead_created` de marketing (con el ID de Meta), webhook `lead.created` y automatizaciones.
- Cada cambio de etapa posterior le informa a Meta el `lead_id` (API de conversiones para CRM): el
  fallback de `SendMarketingEventUseCase` lo lee del lead.
- Los IDs llegan como número en el JSON; `protegerIdsLargosMeta` los pasa a string antes de parsear.
- Mapeo página → org: `config_json.account_id` o el nuevo `config_json.page_id` (cuando `account_id` es la
  cuenta de Instagram).

**Conectar la página** (desde 19-oct-2026): Configuración → Conexiones → **Facebook e Instagram**
(`/configuracion/conexiones/meta`). El admin pega el token de un usuario del sistema del Business Manager;
`ConnectMetaPageUseCase` lista sus páginas (`GET /me/accounts`), toma el **page token** de la elegida, la
suscribe a `leadgen` (`POST /{page}/subscribed_apps`) y guarda el page token cifrado + `page_id`/`page_name`
en `org_integrations` (provider `instagram`, conserva la config de la bandeja). El token pegado no se guarda.
Rutas `GET /integrations/meta` y `POST /integrations/meta/connect` en [[API-crm]] (sólo admin/owner).

**Configuración en Meta (hecha 19-oct-2026 para Marcela)**: app "Asistente IA Inmobiliaria"
(985484797782300) con el caso de uso de clientes potenciales; webhook del objeto Page apuntando a
`/public/inbox/meta` con el campo `leadgen` suscrito. `META_APP_SECRET` y `META_VERIFY_TOKEN` son secrets del
repo que el deploy de api-public sincroniza. La app tiene que estar **publicada** para recibir leads reales
(política en `/privacidad`). Usar un usuario del sistema propio ("VendéPro"), no el del bot de n8n.

## Frontend

- `/leads` (kanban + tabla, drag-drop entre stages)
- `/leads/[id]` (detalle, editar, historial, tags, next step)
- Componentes IA: `AIChatPanel`, `AIFloatingButton` (asociados a leads)

## Relacionados

- [[Dominio-Contactos]] (cada lead crea/usa un contact)
- [[Dominio-Tags]]
- [[Dominio-Actividades]] (actividades pueden linkear lead_id)
- [[Dominio-Calendario]] (eventos pueden linkear lead_id)
- [[Dominio-Tasaciones]] (tasaciones nacen de un lead)
- [[Dominio-Marketing]] (cada cambio de stage puede disparar evento)
