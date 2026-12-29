/**
 * Idempotent MySQL schema for non-email / non-SMS password recovery tables in the Owner database.
 * Keeps `owner_users` and `tenants` schemas completely untouched.
 */
export async function ensurePasswordRecoverySchema(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`password_recovery_totp\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`principal_type\` ENUM('OWNER', 'TENANT_ADMIN', 'STUDENT') NOT NULL,
      \`principal_id\` BIGINT UNSIGNED NOT NULL,
      \`secret_enc\` TEXT NOT NULL,
      \`iv\` VARCHAR(64) NOT NULL,
      \`auth_tag\` VARCHAR(64) NOT NULL,
      \`is_enabled\` TINYINT(1) NOT NULL DEFAULT 0,
      \`last_used_counter\` BIGINT NULL,
      \`enabled_at\` DATETIME NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uniq_totp_principal\` (\`principal_type\`, \`principal_id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`password_recovery_codes\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`principal_type\` ENUM('OWNER', 'TENANT_ADMIN', 'STUDENT') NOT NULL,
      \`principal_id\` BIGINT UNSIGNED NOT NULL,
      \`code_hint\` VARCHAR(8) NOT NULL,
      \`code_hash\` VARCHAR(128) NOT NULL,
      \`salt\` VARCHAR(64) NOT NULL,
      \`used_at\` DATETIME NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      KEY \`idx_codes_principal_unused\` (\`principal_type\`, \`principal_id\`, \`used_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`password_reset_requests\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`request_code\` VARCHAR(32) NOT NULL,
      \`principal_type\` ENUM('OWNER', 'TENANT_ADMIN', 'STUDENT') NOT NULL,
      \`principal_id\` BIGINT UNSIGNED NOT NULL,
      \`tenant_id\` VARCHAR(100) NULL,
      \`email_snapshot\` VARCHAR(255) NOT NULL,
      \`name_snapshot\` VARCHAR(255) NULL,
      \`reason\` VARCHAR(500) NULL,
      \`status\` ENUM('PENDING', 'APPROVED', 'REJECTED', 'USED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
      \`reset_code_hash\` VARCHAR(128) NULL,
      \`reset_code_salt\` VARCHAR(64) NULL,
      \`reset_code_expires_at\` DATETIME NULL,
      \`approved_by_type\` VARCHAR(20) NULL,
      \`approved_by_id\` BIGINT UNSIGNED NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      \`used_at\` DATETIME NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uniq_reset_req_code\` (\`request_code\`),
      KEY \`idx_reset_status_tenant\` (\`status\`, \`tenant_id\`, \`principal_type\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`password_recovery_audit\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`principal_type\` VARCHAR(20) NULL,
      \`principal_id\` BIGINT UNSIGNED NULL,
      \`email_attempted\` VARCHAR(255) NULL,
      \`method\` VARCHAR(32) NOT NULL,
      \`action\` VARCHAR(40) NOT NULL,
      \`success\` TINYINT(1) NOT NULL DEFAULT 0,
      \`actor_type\` VARCHAR(20) NULL,
      \`actor_id\` BIGINT UNSIGNED NULL,
      \`ip_address\` VARCHAR(64) NULL,
      \`user_agent\` VARCHAR(255) NULL,
      \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      KEY \`idx_audit_lockout\` (\`email_attempted\`, \`success\`, \`created_at\`),
      KEY \`idx_audit_principal\` (\`principal_type\`, \`principal_id\`, \`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}
