# 📋 Kyros — Guía Completa del Sistema

> Guía de referencia para desarrolladores y compañeros de equipo. Cubre arquitectura, flujo de pagos, pruebas y setup.

---

## 🏗️ Arquitectura del Sistema

El sistema Kyros está compuesto por **tres partes** que trabajan juntas:

```
┌─────────────────────────────────────────────────────┐
│                     SUPABASE                        │
│           (Base de datos y autenticación)           │
│  Tabla: appointments, branches, employees,          │
│         services, subscriptions, users              │
└────────────────┬────────────────────────────────────┘
                 │
       ┌─────────┼──────────┐
       │         │          │
┌──────▼──┐ ┌───▼────┐ ┌───▼──────────┐
│ WEB APP │ │MÓVIL   │ │  BOT N8N     │
│ Angular │ │Flutter │ │  WhatsApp    │
│:4200    │ │Android │ │  + Webhook   │
└─────────┘ └────────┘ └──────┬───────┘
                               │
                    ┌──────────▼──────────┐
                    │  MERCADO PAGO       │
                    │  (Pagos en línea)   │
                    └─────────────────────┘
```

---

## 📁 Estructura de Carpetas

```
📦 kyros_bot/
├── 📂 Kyros web/kyros-angular/     ← App web (Angular)
├── 📂 Kyros/                        ← App móvil (Flutter)
├── 📄 kyros_WHATSAPP_BOT_FINAL.json ← Flujo n8n del bot
└── 📄 .env                          ← Variables de entorno (NO subir a Git)
```

---

## 🔐 Variables de Entorno

### Web (Angular) — `environment.ts`
```typescript
supabaseUrl: 'https://wsnofgniiifuhqopqctm.supabase.co'
supabaseKey: 'TU_ANON_KEY'
```

### Móvil (Flutter) — `.env`
```env
SUPABASE_URL=https://wsnofgniiifuhqopqctm.supabase.co
SUPABASE_ANON_KEY=TU_ANON_KEY
```

> ⚠️ **IMPORTANTE**: Nunca subas el archivo `.env` ni credenciales a GitHub.

---

## 💳 Flujo de Pagos con Mercado Pago

### Cómo funciona:

```
1. Cliente escribe al bot de WhatsApp
        ↓
2. Selecciona servicio, sucursal, empleado y fecha
        ↓
3. Bot crea la CITA en Supabase (status: "pending")
        ↓
4. Bot envía el link de pago de Mercado Pago (init_point)
        ↓
5. Cliente paga en Mercado Pago
        ↓
6. Mercado Pago llama al Webhook (Edge Function)
        ↓
7. Webhook actualiza la cita en Supabase:
   status: "completado"
   payment_status: "paid"
        ↓
8. Las estadísticas y calendario se actualizan
```

### Componentes del pago:

| Componente | Descripción | Archivo |
|---|---|---|
| **Bot n8n** | Genera el `init_point` de MP | `kyros_WHATSAPP_BOT_FINAL.json` |
| **Edge Function** | Recibe el webhook de MP y actualiza BD | Supabase → `mp-webhook` |
| **Web/Móvil** | Muestra estadísticas filtrando por `completado` | `statistics.component.ts` / `statistics_screen.dart` |

---

## 🧪 Cómo Probar Pagos (Modo Sandbox)

### Paso 1: Asegúrate de estar en modo prueba

El bot debe usar el **Access Token de PRUEBA** (empieza con `TEST-`):
```
APP_USR-8548712509143352-041301-1a5c3fd30c57d2ecbfaef5b2a9cb0943-3331694694
```

> ⚠️ Para **producción** usa el token que empieza con `APP_USR-` (sin `TEST-`).

### Paso 2: Inicia una cita por WhatsApp

1. Escribe al número de WhatsApp del bot
2. Sigue el flujo: servicio → sucursal → empleado → fecha → hora
3. El bot te enviará el link de pago

### Paso 3: Paga con tarjeta de prueba

En la página de Mercado Pago Sandbox, usa estas tarjetas:

| Tipo | Número | Vencimiento | CVV | Nombre |
|---|---|---|---|---|
| **Visa (aprobada)** | `4009 1753 3280 6176` | Cualquier fecha futura | `123` | APRO |
| **Mastercard (aprobada)** | `5031 7557 3453 0604` | Cualquier fecha futura | `123` | APRO |
| **Rechazada (fondos)** | `4000 0000 0000 0002` | Cualquier fecha futura | `123` | FUND |
| **Rechazada (riesgo)** | `4000 0000 0000 0119` | Cualquier fecha futura | `123` | SECU |

> 💡 El nombre del titular **debe ser exactamente** `APRO` para que el pago sea aprobado.

### Paso 4: Verifica el resultado

Después de pagar, espera ~5 segundos y verifica en:
- **Supabase Table Editor** → `appointments` → la cita debe tener `status: completado`
- **Web** → Estadísticas → debe mostrar $100 de ingreso del día
- **Móvil** → Estadísticas → debe mostrar la cita completada

### Errores comunes al probar:

| Error | Causa | Solución |
|---|---|---|
| Pago aprobado pero cita sigue "pending" | Webhook no recibió la notificación | Verifica los logs del Edge Function `mp-webhook` en Supabase |
| $0 en ingresos | El status es `completado` (español) y el código buscaba `completed` | ✅ Ya corregido en esta sesión |
| Barras del gráfico no aparecen en web | Fecha actual sin citas completadas | Navega al día donde hiciste la prueba |
| Barras del día en móvil no aparecen | Hora UTC vs hora local | ✅ Ya corregido en esta sesión |

---

## 🌐 Cómo Ejecutar el Proyecto

### App Web (Angular)

```bash
# Instalar dependencias (solo la primera vez)
cd "Kyros web/kyros-angular"
npm install

# Ejecutar en modo desarrollo
npx ng serve -o

# Abrir en el navegador
http://localhost:4200
```

### App Móvil (Flutter)

```bash
# Instalar dependencias (solo la primera vez)
cd Kyros
flutter pub get

# Ejecutar en dispositivo/emulador conectado
flutter run

# Para hot reload (ver cambios en tiempo real)
# Presiona 'r' en la terminal donde corre flutter run
```

### Bot n8n (WhatsApp)

1. Abrir n8n en `http://localhost:5678`
2. Ir a **Settings → Import workflow**
3. Cargar el archivo `kyros_WHATSAPP_BOT_FINAL.json`
4. Configurar las credenciales de WhatsApp y Supabase
5. Activar el workflow (toggle en verde)

---

## 👥 Cuentas del Sistema

El sistema tiene **dos tipos de cuentas**:

### 🏢 Dueño de Negocio
- Ve **todas las sucursales** en estadísticas
- Puede filtrar por sucursal
- Acceso completo a gestión (empleados, servicios, sucursales)
- Se registra normalmente en `/register`

### 🏪 Empleado/Sucursal
- Ve **solo su sucursal** asignada
- Estadísticas filtradas automáticamente
- Acceso limitado a su área
- El dueño les crea la cuenta desde Gestión → Sucursales

---

## 🗃️ Base de Datos (Supabase)

**Proyecto:** `Kyros_v1`  
**URL:** `https://wsnofgniiifuhqopqctm.supabase.co`

### Tablas principales:

| Tabla | Descripción |
|---|---|
| `appointments` | Citas del sistema (status: pending/confirmed/completado/cancelled) |
| `branches` | Sucursales del negocio |
| `employees` | Empleados y sus sucursales |
| `services` | Servicios ofrecidos |
| `subscriptions` | Plan de suscripción del usuario |
| `user_profiles` | Perfiles de usuario (dueños y empleados) |

### Estados de una cita (`appointment.status`):

| Estado | Significado | Color |
|---|---|---|
| `pending` | Cita creada, sin confirmar | 🟡 Amarillo |
| `confirmed` | Cita confirmada por el negocio | 🟠 Naranja |
| `completado` | Cita pagada vía Mercado Pago | 🟢 Verde |
| `cancelled` | Cita cancelada | 🔴 Rojo |

> **Nota:** `completado` es en español porque viene del webhook de Mercado Pago. Ambas apps (web y móvil) están configuradas para reconocer tanto `completed` como `completado`.

---

## 🔧 Edge Functions en Supabase

| Función | Descripción | Método |
|---|---|---|
| `mp-webhook` | Recibe notificaciones de pago de MP | POST (sin JWT) |

### Cómo revisar logs del webhook:
1. Ir a **Supabase Dashboard**
2. Edge Functions → `mp-webhook`
3. Ver logs en tiempo real

---

## 🚀 Deploy a Producción

Cuando estés listo para producción:

1. **Cambiar token de MP** en el bot n8n:
   - Buscar el nodo `Generar Link de Pago`
   - Cambiar `TEST-xxx` por el token de producción `APP_USR-xxx`

2. **Actualizar webhook** en el dashboard de MP:
   - Ir a Mercado Pago → Tus Aplicaciones → Webhooks
   - Actualizar la URL al webhook de producción

3. **Build de producción** (web):
   ```bash
   npx ng build --configuration=production
   ```

4. **Build APK** (móvil):
   ```bash
   flutter build apk --release
   # El APK estará en: build/app/outputs/flutter-apk/app-release.apk
   ```

---

## 📞 Soporte

Ante cualquier duda o error:
1. Revisar los **logs del webhook** en Supabase
2. Revisar los **logs de n8n** en el nodo que falló
3. Verificar que el **token de MP** sea el correcto (prueba vs. producción)
