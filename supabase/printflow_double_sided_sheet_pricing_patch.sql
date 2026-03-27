-- Align the print-side catalog copy with the current sheet-based billing logic.
-- Keep multiplier = 1 because the app now reduces the billed sheet count directly
-- for double-sided jobs before applying the print-side multiplier.

update public.catalog_options
set
  pricing = '{"multiplier":1}'::jsonb,
  description = 'Double-sided is billed by sheet count. Example: 10 pages back-to-back prints on 5 sheets per copy.'
where group_code = 'print_side'
  and code = 'double';
