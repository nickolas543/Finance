-- Un equipo que estuvo sin internet ya no pisa un cambio más nuevo hecho en otro: su versión vieja se ignora.
create or replace function touch_synced_at() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;
