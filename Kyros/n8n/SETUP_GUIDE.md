# Guía de Implementación: Chatbot Inteligente Kyros (Gemini + n8n)

Esta guía te permitirá crear un chatbot de WhatsApp/Telegram verdaderamente inteligente, capaz de entender el lenguaje natural, consultar disponibilidad real en tu base de datos y agendar citas respetando los horarios de tus sucursales.

## Arquitectura
*   **Cerebro:** Google Gemini 1.5 Flash (vía Google AI Studio).
*   **Cuerpo (Orquestador):** n8n (automatización de flujos).
*   **Memoria (Base de Datos):** Supabase (PostgreSQL).
*   **Canal:** Telegram (o WhatsApp API).

---

## Paso 1: Preparar la Base de Datos (Supabase)

El chatbot necesita "herramientas" para leer y escribir en tu base de datos de forma segura. Hemos creado funciones SQL específicas para esto.

1.  Ve a tu proyecto en **Supabase** -> **SQL Editor**.
2.  Crea una nueva consulta (New Query).
3.  Copia y pega el contenido del archivo `supabase/chatbot_functions.sql` de este proyecto.
4.  Ejecuta la consulta (**Run**).
    *   Esto creará las funciones: `bot_check_availability`, `bot_get_services`, `bot_get_branches` y `bot_create_appointment`.

---

## Paso 2: Obtener API Key de Google (Gemini)

1.  Ve a [Google AI Studio](https://aistudio.google.com/).
2.  Inicia sesión y haz clic en **"Get API key"**.
3.  Crea una clave nueva (Create API key).
4.  **Cópiala**, la necesitarás en n8n.

---

## Paso 3: Configurar n8n

### 3.1. Crear Credenciales
En tu panel de n8n:
1.  Ve a **Credentials**.
2.  Agrega **Google Gemini API**: Pega la clave que obtuviste en el paso 2.
3.  Agrega **Postgres**: Usa los datos de conexión de tu Supabase (Settings -> Database -> Connection Info).
    *   Host, Database (`postgres`), User (`postgres`), Password, Port (`5432`).
    *   Activa SSL.

### 3.2. Crear el Flujo (Workflow)
Puedes importar el archivo `n8n/chatbot_workflow.json` (si lo has actualizado) o crearlo manualmente así:

1.  **Trigger:** Usa "Telegram Trigger" (o WhatsApp).
2.  **Nodo AI Agent (Recomendado) o Google Gemini Chat:**
    *   Selecciona el modelo **Gemini 1.5 Flash** (es rápido y económico).
    *   **System Instruction (Prompt del Sistema):** Esto es vital. Copia lo siguiente:

    ```text
    Eres Kyros, el asistente virtual experto de la barbería. Tu misión es ayudar a los clientes a agendar citas de manera eficiente y amable.

    REGLAS DE NEGOCIO:
    1.  Siempre saluda y preséntate brevemente.
    2.  Para agendar, necesitas saber:
        -   Qué servicio quiere (corte, barba, etc.).
        -   En qué sucursal (si hay varias).
        -   Fecha y hora deseada.
    3.  ANTES de confirmar cualquier hora, DEBES usar la herramienta `check_availability` para ver si está libre. NUNCA asumas que hay lugar sin revisar.
    4.  Si el cliente propone una hora ocupada o fuera de horario, ofrece las opciones más cercanas que te devuelva la herramienta.
    5.  Para finalizar la reserva, pide Nombre y Teléfono.
    6.  Usa la herramienta `create_appointment` solo cuando tengas todos los datos confirmados por el cliente.

    TONO:
    -   Profesional, moderno y masculino (estilo barbería premium).
    -   Usa emojis con moderación (💈, ✂️, 📅).
    ```

3.  **Tools (Herramientas):**
    *   Conecta nodos de tipo **Postgres** al agente como "Tools".
    *   **Tool 1: `get_services`**: Ejecuta `select * from bot_get_services()`. Descripción para la IA: "Obtiene la lista de servicios y precios".
    *   **Tool 2: `get_branches`**: Ejecuta `select * from bot_get_branches()`. Descripción: "Obtiene las sucursales disponibles".
    *   **Tool 3: `check_availability`**: Ejecuta `select * from bot_check_availability($1, $2, $3)`. Mapea los argumentos (branch_id, date, service_id). Descripción: "Verifica horarios disponibles para un día".
    *   **Tool 4: `create_appointment`**: Ejecuta `select * from bot_create_appointment(...)`. Descripción: "Agenda la cita final en el sistema".

---

## Paso 4: Prueba Final

1.  Activa el workflow en n8n.
2.  Habla con tu bot en Telegram/WhatsApp.
3.  Pídele: *"Quiero un corte de cabello mañana a las 5pm"*.
4.  El bot debería:
    *   Entender tu intención.
    *   Preguntar la sucursal (si no se la diste).
    *   Consultar la BD (usando las funciones SQL).
    *   Confirmar o decirte que está ocupado.
    *   Agendar la cita y darte confirmación.

¡Ahora tienes un recepcionista con IA real conectado a tu negocio!
