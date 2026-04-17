-- Función para consultar disponibilidad REAL
-- Verifica horarios de sucursal y citas existentes
create or replace function bot_check_availability(
  p_branch_id uuid,
  p_date date,
  p_service_id uuid
) returns table (
  time_slot time
) language plpgsql security definer as $$
declare
  v_duration int;
  v_schedule jsonb;
  v_day_index int; -- 0 = Lunes, 6 = Domingo
  v_day_config jsonb;
  v_open_time time;
  v_close_time time;
  v_slot time;
begin
  -- 1. Obtener duración del servicio
  select duration_minutes into v_duration from services where id = p_service_id;
  if v_duration is null then return; end if;

  -- 2. Obtener horario de la sucursal
  select schedule into v_schedule from branches where id = p_branch_id;
  if v_schedule is null then return; end if;

  -- 3. Determinar día de la semana (Postgres: isodow 1=Lunes...7=Domingo -> Ajustar a 0=Lunes...6=Domingo)
  v_day_index := extract(isodow from p_date)::int - 1;
  
  -- 4. Buscar configuración del día
  -- El JSON es una lista, buscamos el objeto con "day": v_day_index
  select elem into v_day_config
  from jsonb_array_elements(v_schedule) elem
  where (elem->>'day')::int = v_day_index;

  -- 5. Validar si abre ese día
  if v_day_config is null or (v_day_config->>'active')::boolean is not true then
    return; -- Cerrado
  end if;

  -- 6. Parsear horas de apertura/cierre
  v_open_time := (v_day_config->>'open')::time;
  v_close_time := (v_day_config->>'close')::time;

  -- 7. Generar slots
  v_slot := v_open_time;
  
  while v_slot + (v_duration || ' minutes')::interval <= v_close_time loop
    -- Verificar conflictos
    if not exists (
      select 1 from appointments a
      where a.branch_id = p_branch_id
      and a.start_time::date = p_date
      and a.status not in ('cancelled', 'completed') -- Ignorar canceladas/completadas
      and (
        (a.start_time::time, a.end_time::time) overlaps (v_slot, v_slot + (v_duration || ' minutes')::interval)
      )
    ) then
      return query select v_slot;
    end if;
    
    v_slot := v_slot + interval '30 minutes'; -- Intervalo de slots
  end loop;
end;
$$;

-- Función para obtener servicios de una sucursal (o todos)
create or replace function bot_get_services()
returns table (
  id uuid,
  name text,
  price numeric,
  duration int
) language sql security definer as $$
  select id, name, price, duration_minutes from services order by name;
$$;

-- Función para obtener sucursales (para que el bot sepa cuál elegir)
create or replace function bot_get_branches()
returns table (
  id uuid,
  name text
) language sql security definer as $$
  select id, name from branches order by name;
$$;

-- Función para agendar cita con validación completa
create or replace function bot_create_appointment(
  p_branch_id uuid,
  p_service_id uuid,
  p_client_name text,
  p_client_phone text,
  p_date date,
  p_time time
) returns jsonb language plpgsql security definer as $$
declare
  v_duration int;
  v_start_timestamp timestamptz;
  v_end_timestamp timestamptz;
  v_appt_id uuid;
  v_user_id uuid;
  v_overlap boolean;
begin
  -- 1. Validar datos básicos
  select duration_minutes into v_duration from services where id = p_service_id;
  if v_duration is null then
    return jsonb_build_object('success', false, 'message', 'Servicio no encontrado');
  end if;

  -- 2. Calcular timestamps
  v_start_timestamp := (p_date || ' ' || p_time)::timestamptz;
  v_end_timestamp := v_start_timestamp + (v_duration || ' minutes')::interval;

  -- 3. Validar conflicto (Doble check de seguridad)
  select exists (
    select 1 from appointments a
    where a.branch_id = p_branch_id
    and a.status not in ('cancelled', 'completed')
    and (a.start_time, a.end_time) overlaps (v_start_timestamp, v_end_timestamp)
  ) into v_overlap;

  if v_overlap then
    return jsonb_build_object('success', false, 'message', 'El horario seleccionado ya no está disponible.');
  end if;

  -- 4. Obtener user_id (Dueño de la sucursal para asignar la cita)
  select user_id into v_user_id from branches where id = p_branch_id;

  -- 5. Insertar
  insert into appointments (
    user_id, branch_id, service_id, client_name, client_phone,
    start_time, end_time, status, notes, created_at
  ) values (
    v_user_id, p_branch_id, p_service_id, p_client_name, p_client_phone,
    v_start_timestamp, v_end_timestamp, 'confirmed', 'Agendado por KyrosBot', now()
  ) returning id into v_appt_id;

  return jsonb_build_object('success', true, 'appointment_id', v_appt_id);
exception when others then
  return jsonb_build_object('success', false, 'message', SQLERRM);
end;
$$;
