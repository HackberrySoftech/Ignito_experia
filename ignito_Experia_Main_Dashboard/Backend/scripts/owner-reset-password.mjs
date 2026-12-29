/**
 * One-time local CLI emergency password reset for Platform Owner accounts (`owner_users`).
 *
 * Security: runs ONLY from a local terminal with database access — NEVER exposed as an HTTP endpoint.
 *
 * Usage (from ignito_Experia_Main_Dashboard/Backend):
 *   node scripts/owner-reset-password.mjs --list
 *   node scripts/owner-reset-password.mjs --email owner@ignito.com --password "<newStrongPassword>"
 *   node scripts/owner-reset-password.mjs   (interactive prompt; password input is hidden)
 */
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return "";
  return String(process.argv[idx + 1] || "").trim();
}

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = function (str) {
      if (str.includes(question)) {
        origWrite.call(rl, question);
      }
    };
    rl.question(question, (ans) => {
      rl.close();
      process.stdout.write("\n");
      resolve(ans);
    });
  });
}

async function main() {
  const listOnly = process.argv.includes("--list");
  const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "3306", 10),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ignito_experia",
    waitForConnections: true,
    connectionLimit: 2,
  });

  try {
    if (listOnly) {
      const [rows] = await pool.query(
        "SELECT `OwnerId`, `FullName`, `Email`, `Role`, `Status` FROM `owner_users` ORDER BY `OwnerId` ASC"
      );
      if (!rows.length) {
        console.log("No rows found in owner_users.");
      } else {
        console.table(rows);
      }
      return;
    }

    let email = getArg("--email").toLowerCase();
    let newPassword = getArg("--password");

    if (!email) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      email = (await ask(rl, "Owner Email: ")).toLowerCase();
      rl.close();
    }
    if (!email) {
      console.error("Error: Owner email is required.");
      process.exitCode = 1;
      return;
    }

    const [rows] = await pool.query(
      "SELECT `OwnerId`, `Email`, `FullName`, `Status` FROM `owner_users` WHERE LOWER(`Email`) = ? LIMIT 1",
      [email]
    );
    const owner = rows[0];
    if (!owner) {
      console.error(`Error: No owner account found for email '${email}'. Run with --list to check emails.`);
      process.exitCode = 1;
      return;
    }

    if (!newPassword) {
      newPassword = await askHidden("New Password (min 8 chars, hidden): ");
      const confirm = await askHidden("Confirm New Password (hidden): ");
      if (newPassword !== confirm) {
        console.error("Error: Passwords do not match.");
        process.exitCode = 1;
        return;
      }
    }

    if (!newPassword || newPassword.length < 8) {
      console.error("Error: Password must be at least 8 characters long.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const [result] = await pool.query(
      "UPDATE `owner_users` SET `PasswordHash` = ?, `UpdatedDate` = NOW() WHERE `OwnerId` = ?",
      [passwordHash, owner.OwnerId]
    );

    const [verifyRows] = await pool.query(
      "SELECT `OwnerId`, `Email`, LENGTH(`PasswordHash`) AS `HashLen`, `UpdatedDate` FROM `owner_users` WHERE `OwnerId` = ? LIMIT 1",
      [owner.OwnerId]
    );
    const updated = verifyRows[0];
    console.log(
      `Success: Updated ${result.affectedRows} row in DB '${process.env.DB_NAME || "ignito_experia"}' for Owner #${updated.OwnerId} (${updated.Email}), hash length=${updated.HashLen}.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Failed to reset owner password:", err.message);
  process.exit(1);
});
