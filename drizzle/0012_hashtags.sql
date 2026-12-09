ALTER TABLE "pieces" ADD COLUMN "hashtags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- Hashtags written as the last lines of a caption move into their own field.
UPDATE "pieces" SET
  "hashtags" = (
    SELECT coalesce(jsonb_agg(found[1]), '[]'::jsonb)
    FROM regexp_matches(substring("caption" from '((?:\s*\n\s*(?:#[[:alnum:]_]+\s*)+)+)$'), '#([[:alnum:]_]+)', 'g') AS found
  ),
  "caption" = regexp_replace("caption", '(\s*\n\s*(#[[:alnum:]_]+\s*)+)+$', '')
WHERE "caption" ~ '\n\s*(#[[:alnum:]_]+\s*)+$';
