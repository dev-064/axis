-- A day can hold a gym slot and a run slot at once.
alter table plan_slots drop constraint if exists plan_slots_week_start_day_of_week_key;
alter table plan_slots
  add constraint plan_slots_week_day_slot_key unique (week_start, day_of_week, slot);

create or replace function fn_copy_week(p_week_start date, p_from date)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  insert into plan_slots (week_start, day_of_week, slot, note)
  select p_week_start, day_of_week, slot, note from plan_slots where week_start = p_from
  on conflict (week_start, day_of_week, slot) do update
    set note = excluded.note, updated_at = now();
  get diagnostics n = row_count;
  return n;
end $$;
