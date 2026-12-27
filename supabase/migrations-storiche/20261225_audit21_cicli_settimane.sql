-- Audit 21 punti, punto 3B: senza prossimo check i cicli Allenamento
-- usano chiavi settimana assolute (1-6, 7-12, 13-18, ...). La guardia
-- cliente accettava solo chiavi di 1-2 cifre (fino alla settimana 99):
-- allargata a 1-4 cifre, stessa funzione e stesse protezioni, cosi'
-- lo storico Kg/Rep dei cicli successivi non viene scartato dal server.
-- Da eseguire sul database vivo PRIMA di pubblicare il blocco B.
-- Per un ripristino da zero e' gia' inclusa in supabase/schema.sql:
-- non rieseguirla dopo lo schema consolidato.

create or replace function public.guardia_scheda_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fusi jsonb;
  programmi_fusi jsonb;
  programma jsonb;
  programma_nuovo jsonb;
  esercizi_fusi jsonb;
  esercizio jsonb;
  esercizio_nuovo jsonb;
  settimane_pulite jsonb;
  settimana_chiave text;
  settimana_valore jsonb;
  i integer;
  j integer;
  chiave text;
begin
  if auth.uid() is null or public.is_coach() then
    return new;
  end if;
  if auth.uid() <> old.cliente_id or not public.is_cliente_approvato(old.cliente_id) then
    raise exception 'Scheda non modificabile';
  end if;
  if pg_column_size(coalesce(new.dati, '{}'::jsonb)) > 2097152 then
    raise exception 'Scheda troppo grande';
  end if;

  new.id := old.id;
  new.cliente_id := old.cliente_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  fusi := coalesce(old.dati, '{}'::jsonb);

  foreach chiave in array array[
    'diarioAlimentare', 'diarioAlimentareMeta',
    'alimentiPersonalizzati', 'giornateAlimentari', 'feedbackMacro'
  ] loop
    if coalesce(new.dati, '{}'::jsonb) ? chiave
       and pg_column_size(new.dati -> chiave) <= 1048576
       and (
         (chiave in ('diarioAlimentare', 'diarioAlimentareMeta')
           and jsonb_typeof(new.dati -> chiave) = 'object')
         or (chiave in ('alimentiPersonalizzati', 'giornateAlimentari', 'feedbackMacro')
           and jsonb_typeof(new.dati -> chiave) = 'array')
       ) then
      fusi := jsonb_set(fusi, array[chiave], new.dati -> chiave, true);
    end if;
  end loop;

  if jsonb_typeof(old.dati -> 'programmi') = 'array'
     and jsonb_typeof(new.dati -> 'programmi') = 'array'
     and jsonb_array_length(old.dati -> 'programmi') = jsonb_array_length(new.dati -> 'programmi') then
    programmi_fusi := old.dati -> 'programmi';
    for i in 0 .. jsonb_array_length(programmi_fusi) - 1 loop
      programma := programmi_fusi -> i;
      programma_nuovo := new.dati -> 'programmi' -> i;
      if jsonb_typeof(programma_nuovo -> 'noteGenerali') = 'array'
         and pg_column_size(programma_nuovo -> 'noteGenerali') <= 262144 then
        programma := jsonb_set(programma, array['noteGenerali'], programma_nuovo -> 'noteGenerali', true);
      end if;
      if jsonb_typeof(programma -> 'esercizi') = 'array'
         and jsonb_typeof(programma_nuovo -> 'esercizi') = 'array'
         and jsonb_array_length(programma -> 'esercizi') = jsonb_array_length(programma_nuovo -> 'esercizi') then
        esercizi_fusi := programma -> 'esercizi';
        for j in 0 .. jsonb_array_length(esercizi_fusi) - 1 loop
          esercizio := esercizi_fusi -> j;
          esercizio_nuovo := programma_nuovo -> 'esercizi' -> j;
          foreach chiave in array array['kg', 'repChiuse'] loop
            if esercizio_nuovo ? chiave
               and jsonb_typeof(esercizio_nuovo -> chiave) in ('string', 'number')
               and char_length(esercizio_nuovo ->> chiave) <= 100 then
              esercizio := jsonb_set(esercizio, array[chiave], esercizio_nuovo -> chiave, true);
            end if;
          end loop;
          if jsonb_typeof(esercizio_nuovo -> 'settimane') = 'object'
             and pg_column_size(esercizio_nuovo -> 'settimane') <= 131072 then
            settimane_pulite := '{}'::jsonb;
            for settimana_chiave, settimana_valore in
              select * from jsonb_each(esercizio_nuovo -> 'settimane')
            loop
              if settimana_chiave ~ '^[0-9]{1,4}$'
                 and jsonb_typeof(settimana_valore) = 'object' then
                settimane_pulite := jsonb_set(
                  settimane_pulite,
                  array[settimana_chiave],
                  jsonb_strip_nulls(jsonb_build_object(
                    'kg', case when jsonb_typeof(settimana_valore -> 'kg') in ('string', 'number')
                               and char_length(settimana_valore ->> 'kg') <= 100
                          then settimana_valore -> 'kg' end,
                    'repChiuse', case when jsonb_typeof(settimana_valore -> 'repChiuse') in ('string', 'number')
                               and char_length(settimana_valore ->> 'repChiuse') <= 100
                          then settimana_valore -> 'repChiuse' end
                  )),
                  true
                );
              end if;
            end loop;
            esercizio := jsonb_set(esercizio, array['settimane'], settimane_pulite, true);
          end if;
          esercizi_fusi := jsonb_set(esercizi_fusi, array[j::text], esercizio, false);
        end loop;
        programma := jsonb_set(programma, array['esercizi'], esercizi_fusi, true);
      end if;
      programmi_fusi := jsonb_set(programmi_fusi, array[i::text], programma, false);
    end loop;
    fusi := jsonb_set(fusi, array['programmi'], programmi_fusi, true);
  end if;

  new.dati := fusi;
  return new;
end;
$$;
