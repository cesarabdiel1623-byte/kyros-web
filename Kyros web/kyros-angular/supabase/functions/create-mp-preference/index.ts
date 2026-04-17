import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    const requestData = await req.json()
    const { cita_id } = requestData

    if (!cita_id) {
      return new Response(JSON.stringify({ error: 'Falta el cita_id' }), { 
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 1. Fetch the appointment details
    const { data: cita, error: citaError } = await supabaseClient
      .from('citas')
      .select('*, negocios(*)')
      .eq('id', cita_id)
      .single()

    if (citaError || !cita) {
      return new Response(JSON.stringify({ error: 'Cita no encontrada' }), { 
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const negocio = cita.negocios;

    if (!negocio.enable_mp_payments || !negocio.mp_access_token) {
      return new Response(JSON.stringify({ disabled: true, error: 'Pagos no habilitados para esta sucursal' }), { 
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 2. Form the payload for Mercado Pago
    const body = {
      items: [
        {
          id: cita.id.toString(),
          title: `Cita: ${cita.servicio || 'Servicio'} - ${negocio.nombre}`,
          description: `Cobro de cita agendada en Kyros`,
          quantity: 1,
          currency_id: 'MXN', // Or dynamic if needed
          unit_price: Number(cita.monto_total || 0)
        }
      ],
      payer: {
        email: cita.cliente_email || 'correo@prueba.com',
      },
      external_reference: cita.id.toString(),
      // Webhook URL (cambia SUPABASE_URL por tu URL de funciones cuando esté en prod)
      notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-webhook?cita_id=${cita.id}`
    };

    // 3. Make the API Request to Mercado Pago Checkout
    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${negocio.mp_access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const mpData = await mpResponse.json();

    if (!mpResponse.ok) {
      console.error("MP Error:", mpData);
      return new Response(JSON.stringify({ error: 'Error al generar link de pago', details: mpData }), { 
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 4. Update the cita with the preference ID
    await supabaseClient
      .from('citas')
      .update({ mp_preference_id: mpData.id })
      .eq('id', cita.id);

    return new Response(JSON.stringify({
      preference_id: mpData.id,
      init_point: mpData.init_point, // Link for the user to pay
      sandbox_init_point: mpData.sandbox_init_point
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    console.error(err)
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
