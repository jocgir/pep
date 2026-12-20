-- Translations of the texts of banks, programs and exercises (server/translations.ts).
-- lang: the language the texts are written in (NULL: not known). i18n: JSON, the same texts in other languages,
-- { "en": { "name": "…", "description": "…", "mt": true }, … }; mt marks a machine translation.
ALTER TABLE banks ADD COLUMN lang TEXT;
ALTER TABLE banks ADD COLUMN i18n TEXT;
ALTER TABLE programs ADD COLUMN lang TEXT;
ALTER TABLE programs ADD COLUMN i18n TEXT;
ALTER TABLE exercises ADD COLUMN i18n TEXT;
