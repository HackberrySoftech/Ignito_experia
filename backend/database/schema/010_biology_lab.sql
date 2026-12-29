-- Biology Virtual Laboratory (additive: one new table, never alters existing ones).
-- NOT run at API startup. Apply it once with: node scripts/create_biology_tables.mjs
-- UserId has no foreign key, as in the chemistry and physics labs.

CREATE TABLE IF NOT EXISTS `biology_saved_sessions` (
  `Id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `TenantId` VARCHAR(64) NOT NULL,
  `UserId` INT NOT NULL,
  `ModuleId` VARCHAR(40) NOT NULL,
  `Name` VARCHAR(120) NOT NULL,
  `State` JSON NOT NULL COMMENT 'Parameters, simulation state and activity log',
  `CreatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `UpdatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_BioSessions_Name` (`UserId`, `Name`),
  INDEX `IDX_BioSessions_User` (`UserId`, `UpdatedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
