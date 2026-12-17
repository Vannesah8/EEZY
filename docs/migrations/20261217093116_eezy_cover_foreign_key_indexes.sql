-- Exact SQL recorded in the connected EEZY project migration history.
DO $index$ DECLARE r record; BEGIN
FOR r IN SELECT n.nspname AS schema_name,t.relname AS table_name,c.conname, (SELECT string_agg(quote_ident(a.attname),', ' ORDER BY k.ord) FROM unnest(c.conkey) WITH ORDINALITY k(attnum,ord) JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum) AS cols
FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
WHERE c.contype='f' AND n.nspname IN ('public','eezy_private') AND NOT EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid AND i.indisvalid AND i.indpred IS NULL AND i.indexprs IS NULL AND i.indnkeyatts>=cardinality(c.conkey) AND (SELECT array_agg(x ORDER BY x) FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(x,ord) WHERE ord<=cardinality(c.conkey))=(SELECT array_agg(x ORDER BY x) FROM unnest(c.conkey) x))
LOOP EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I.%I (%s)', 'eezy_fk_'||substr(md5(r.schema_name||'.'||r.conname),1,20),r.schema_name,r.table_name,r.cols); END LOOP; END $index$;
