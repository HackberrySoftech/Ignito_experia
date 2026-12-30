-- Labs without a container are saved with RuntimeType 'browser', which the old ENUM column refused
-- ("Data truncated for column 'RuntimeType'"). VARCHAR(50) matches schema.sql; existing values are kept.
-- The owner backend runs this at startup; run it by hand only if its database user may not ALTER tables.
ALTER TABLE `labs` MODIFY COLUMN `RuntimeType` VARCHAR(50) NOT NULL DEFAULT 'ide';
