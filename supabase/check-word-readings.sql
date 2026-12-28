-- =====================================================================
-- Polycards: words that still have no hiragana reading
-- Read-only: lists words, changes nothing. Run after
-- polycards-word-readings.sql.
-- =====================================================================

select english, japanese from public.words
where school_id is null   -- library words only (needs polyvo-school-packs-1.sql)
  and (reading is null or btrim(reading) = '')
order by english;
