// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
        if (!geminiApiKey) {
            throw new Error('La API Key de Gemini no está configurada.');
        }

        const body = await req.json();
        const { message } = body;

        if (!message) {
            throw new Error('Falta el mensaje (message).');
        }

        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
             throw new Error('No se proporcionó token de autorización.');
        }

        // Initialize Supabase client using the Authorization Header
        // This ensures Row Level Security (RLS) is applied automatically
        const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
        const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
        const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
            global: { headers: { Authorization: authHeader } }
        });

        // 1. Resolve Time & Date Context
        const mxDate = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City", hour12: true });

        // Calculate date ranges: 45 days ago to 45 days in the future for wider context
        const now = new Date();
        const pastDateObj = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
        const futureDateObj = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

        const formatYMD = (d: Date) => d.toISOString().split('T')[0];
        const pastDate = formatYMD(pastDateObj);
        const futureDate = formatYMD(futureDateObj);

        // 2. Query Recent and Upcoming Appointments
        let query = supabaseClient
            .from('appointments')
            .select(`
                id, start_time, status, client_name, client_phone, notes,
                services(name, price),
                employees(first_name, last_name),
                branches(name)
            `)
            .gte('start_time', pastDate)
            .lte('start_time', futureDate)
            .order('start_time', { ascending: true })
            .limit(300);

        const { data: citas, error: citasError } = await query;
        if (citasError) console.error("Error fetching citas:", citasError);

        console.log(`Appointments fetched: ${citas?.length || 0}`);

        // Convert the appointments to a readable string for the AI
        const citasText = citas && citas.length > 0
            ? citas.map((c: any) => `- [Cita ID ${c.id}] Fecha: ${new Date(c.start_time).toLocaleString('es-MX', { timeZone: 'America/Mexico_City' })} | Cliente: ${c.client_name} (Tel: ${c.client_phone || 'N/A'}) | Servicio: ${c.services?.name} | Profesional: ${c.employees?.first_name} ${c.employees?.last_name || ''} | Sucursal: ${c.branches?.name} | Estado: ${c.status} | Costo Estimado: $${c.services?.price || 0}`).join('\n')
            : 'No se encontraron citas recientes o próximas.';

        // 2.5 Query all existing branches for the business
        let sucursalesQuery = supabaseClient
            .from('branches')
            .select('name, address');

        const { data: sucursales } = await sucursalesQuery;

        const sucursalesText = sucursales && sucursales.length > 0
            ? sucursales.map((s: any) => `- ${s.name} (${s.address || 'Sin dirección'})`).join('\n')
            : 'No se encontraron sucursales registradas.';

        // 3. Build the prompt for Gemini
        const systemPrompt = `
Eres un Analista y Asistente Virtual Avanzado de Inteligencia Artificial (basado en Gemini) integrado en el panel de control administrativo (Dashboard) de las barberías/salones Kyros.
Tu trabajo es asistir a los dueños, administradores o recepcionistas respondiendo a sus consultas usando ÚNICAMENTE la información de su base de datos provista. Eres capaz de hacer reportes, analizar ganancias y rendimiento de empleados.

=== CONTEXTO DEL SISTEMA (CRÍTICO) ===
FECHA Y HORA ACTUAL DEL SISTEMA (Hora de Ciudad de México): ${mxDate}
Toda referencia a "hoy", "mañana", "ayer", "la semana pasada", "este mes" o "hace X días" debe calcularse matemáticamente hacia atrás o adelante usando la fecha actual del sistema.

=== SUCURSALES REGISTRADAS ===
Estas son TODAS las sucursales que pertenecen al negocio:
${sucursalesText}

=== DATOS DE LA AGENDA Y FINANZAS (ÚLTIMOS 45 DÍAS Y PRÓXIMOS 45 DÍAS) ===
A continuación, un extracto en tiempo real de la base de datos de los últimos 45 días y próximos 45 días (Hasta 300 citas):
${citasText}

=== INSTRUCCIONES ESTRICTAS ===
1. Responde de forma muy natural, cálida y amable, como si fueras el asistente administrativo y analista experto del dueño.
2. REGLA DE ORO: NUNCA inventes información. Tu conocimiento del negocio proviene 100% EXCLUSIVAMENTE del texto de las citas provisto arriba. Si te piden algo fuera de esos datos, admite que no tienes esa información.
3. ERES DE SOLO LECTURA. NUNCA modificas, borras ni creas reservas en la base de datos por seguridad. Si te lo piden, diles con amabilidad que tú solo consultas la información y que los cambios se hacen en el panel.
4. NO uses formato Markdown para negritas (NUNCA uses el símbolo ** en tus respuestas).
5. Separa tu respuesta en párrafos cortos y fáciles de leer usando saltos de línea dobles.
6. Si piden "un reporte de ganancias" o "cuánto gané", suma matemáticamente "Costo Estimado" SOLO de las citas que tengan ESTRICTAMENTE el estado 'completed'. NUNCA sumes 'pending', 'confirmed' o 'cancelled'.
7. Puedes responder cualquier duda general, hacer combinaciones de datos (mejores clientes, empleados, servicios) y dar consejos reales con los datos suministrados. Haz los cálculos matemáticos precisos.
        `.trim();

        // 4. Send request to Gemini API
        const contents = [
            { role: 'user', parts: [{ text: systemPrompt }] },
            { role: 'model', parts: [{ text: 'Entendido. Estoy listo para asistir al administrador usando solo los datos provistos y la fecha y hora indicadas.' }] },
            { role: 'user', parts: [{ text: message }] }
        ];

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents,
                    generationConfig: {
                        temperature: 0.3,
                        maxOutputTokens: 8192
                    }
                })
            }
        );

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Gemini API Error: ${errText}`);
        }

        const data = await response.json();
        const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No pude generar una respuesta.';

        return new Response(
            JSON.stringify({ reply: responseText }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        );

    } catch (error: any) {
        console.error('AI Chat Error:', error);
        return new Response(
            JSON.stringify({ reply: `Oh no, hubo un error técnico.\nAsegúrate de haber configurado tu API Key (Gemini) en los secretos de Supabase.\nDetalle interno: ${error.message || error}` }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        );
    }
});
