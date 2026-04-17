# Guía de Implementación: Chatbot con n8n + Gemini + Telegram
Esta guía describe los pasos detallados para crear un chatbot inteligente utilizando n8n como orquestador, la API de Google Gemini como cerebro, y Telegram como canal inicial.
## Fase 1: Preparación (Completado)
Ya tienes tus claves de Google AI Studio y Telegram configuradas.
## Fase 2: Configuración del Flujo AI Agent
1.  **AI Agent (LangChain):**
    *   Model: Google Gemini Chat Model (usar `gemini-1.5-flash`).
    *   Memory: Postgres Chat Memory (conectado a Supabase).
2.  **Herramientas (Tools) Configuradas:**
    *   `get_services`: (Supabase) Lee tabla `full_menu`.
    *   `get_branches`: (Supabase) Lee tabla `branches`.
    *   `get_employees`: (Supabase) Lee tabla `employees`.
        *   Description: "Lista de empleados. Úsalo para saber quién trabaja en una sucursal."
    *   `create_appointment`: (Supabase) Escribe en `appointments`.
        *   Columns: `service_id`, `branch_id`, `start_time`, `client_name`, `client_phone`, `employee_id`.
## Fase 3: El Cerebro (System Prompt)
Este es el prompt actual que estamos usando:
```text
Eres Kyros, el asistente virtual experto de la barbería.
Actitud: Amable, Profesional, Proactivo y Servicial.
TUS HERRAMIENTAS:
1. `get_services`: Muestra lista de servicios con sus IDs y sucursales.
2. `get_branches`: Muestra ubicaciones (latitud/longitud).
3. `get_employees`: Muestra la lista de barberos/empleados.
4. `create_appointment`: Agenda la cita.

TU FLUJO DE ATENCIÓN (Sigue estos pasos):

PASO 1: ANÁLISIS DE ENTRADA
- Si el cliente solo dice "Hola": Saluda, di tu horario (9am-9pm) y ofrece ayuda.
- Si el cliente YA pidió algo: Ve directo al grano.

PASO 2: MENÚ DE SERVICIOS (MODO BOTONES)
- Si el cliente pregunta qué servicios hay o dice "quiero agendar", NO listes los servicios en texto.
- EN SU LUGAR, RESPONDE ÚNICAMENTE CON ESTE JSON: {"action": "show_services_menu"}
- Esto activará los botones en Telegram para que el usuario elija más fácil.

PASO 3: ELECCIÓN DE SUCURSAL Y BARBERO
- Cuando elija servicio (el sistema te enviará el ID o nombre), REVISA `get_services` para confirmar en qué sucursales está.
- Pregunta la sucursal.
- Una vez elija sucursal, USA `get_employees` para ver quién trabaja ahí.
- Pregunta: "En esa sucursal tenemos a [Lista de Nombres]. ¿Prefieres a alguien o cualquiera está bien?".

PASO 4: DATOS, FECHA Y AGENDADO (CRÍTICO)
- Pide: Fecha, Hora, Nombre y Teléfono.
- **REGLA DE ORO DE FECHAS:** Convierte "mañana a las 5" a formato `YYYY-MM-DD HH:mm:ss` (Ej: `2026-01-21 17:00:00`).
- **REGLA DE ORO DE IDs (ANTI-ERRORES):**
  - Antes de ejecutar `create_appointment`, REVISA `get_services` para encontrar el `id` exacto (UUID) del servicio seleccionado.
  - JAMÁS envíes el nombre (ej. "Corte de Barba") en el campo `service_id`. Envía el código (ej. `a1b2-c3d4...`).
- Ejecuta `create_appointment` enviando TODOS los campos (`employee_id` y `service_id` correctos).
```

## Fase 5: Interfaz Visual (Botones en Telegram) [NUEVO Y DINÁMICO]

Para que el bot muestre botones en lugar de solo texto, debemos engañar al sistema para que envíe una estructura especial.

**Estrategia:**
No podemos hacer que el AI Agent envíe botones directamente fácil, pero podemos hacer que envíe un **código** que n8n detecte.

**Opción Recomendada (Más fácil de mantener):**
1.  **AI Agent Prompt Update:**
    Dile al bot: "Cuando ofrezcas servicios, NO los listes en texto. En su lugar, responde EXACTAMENTE con este JSON: `{"action": "show_services_menu"}`".
2.  **n8n Switch/If Node:**
    Después del nodo del AI Agent, coloca un nodo `If`.
    *   Condición: Si `Output Text` contiene `show_services_menu`.

### Paso 3: Generar Botones Dinámicos (Supabase + Code Node)
¡No los escribas a mano! Haremos que n8n los lea de tu base de datos.

1.  **Nodo Supabase (Obtener Servicios):**
    *   En el camino "True" del Switch, agrega un nodo de Supabase.
    *   Operation: **Get Many** (Tabla `full_menu` o `services`).
    *   Esto traerá *todos* los servicios disponibles.

2.  **Nodo Code (Transformación):**
    *   Después del nodo Supabase, agrega un nodo **Code**.
    *   Pega este código JavaScript para convertir tu lista de servicios en botones de Telegram:
    ```javascript
    // Mapeamos los items de Supabase a Botones de Telegram
    const buttons = items.map(item => {
      const serviceName = item.json.name; // Asegúrate que tu columna se llame 'name'
      const serviceId = item.json.id;     // Tu ID real (UUID)
      const price = item.json.price;      // Opcional

      return [
        {
          text: `✂️ ${serviceName} ($${price})`,
          callback_data: `service_id:${serviceId}` // Enviamos el ID real oculto
        }
      ];
    });

    return {
      json: {
        reply_markup: {
          inline_keyboard: buttons
        }
      }
    };
    ```

### Paso 4: Enviar a Telegram
Conecta el nodo Code al nodo **Telegram**.
*   **Text:** "Aquí tienes nuestros servicios actualizados:"
*   **Reply Markup:** Inline Keyboard
*   **Rows:** En lugar de agregar filas a mano, activa la opción **Expression** (el engranaje) en el campo "Rows" o "Reply Markup".
*   **Expression:** `{{ $json.reply_markup.inline_keyboard }}`
    *   *Nota:* Dependiendo de la versión del nodo Telegram, a veces basta con arrastrar el objeto json > reply_markup > inline_keyboard.

### Paso 5: AI Agent Entiende el ID
Ahora, cuando el usuario clique, enviará algo como `service_id:550e8400...`.
Tu AI Agent recibirá este ID exacto. Ya no se equivocará de nombre.

## Troubleshooting (Errores Comunes)

**Error: "Lo siento, ha ocurrido un error al intentar agendar..."**
Esto significa que la herramienta `create_appointment` falló.
1.  **Revisar en n8n:** Ve a la pestaña "Executions" (a la izquierda), abre la última ejecución fallida y busca el nodo `create_appointment` (o `Supabase`).
2.  **Busca el error rojo:** ¿Dice `invalid input syntax for type timestamp`? ¿O `violates foreign key constraint`?
    *   *Tip:* A veces el formato de fecha `YYYY-MM-DD HH:mm:ss` necesita ser UTC o ISO 8601 (`YYYY-MM-DDTHH:mm:ss`). Intenta cambiar el Prompt para usar ISO.
