// Add the five FREE browser science labs (and their "Science" category) to ignito_experia_owner.
// Add the five FREE browser science labs (and their "Science" category) to ignito_experia_owner.
//
// My Labs lists a free lab only when it has an active row with AccessType = 'FREE' in the owner
// database. Without these rows the catalogue shows the built-in "... Virtual Laboratory" cards.
//
// Insert only: a lab whose LabCode already exists is reported and left exactly as it is.
// Idempotent; supports --dry-run.
// Usage: node database/031_add_free_science_labs.mjs [--dry-run]

import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const DRY_RUN = process.argv.includes("--dry-run");
const LABS = "`ignito_experia_owner`.`labs`";
const CATEGORIES = "`ignito_experia_owner`.`lab_categories`";
const CATEGORY = "Science";

const FREE_LABS = [
  { LabCode: "Chemistry_Lab", Title: "Chemistry Lab", Logo: "https://cdn-icons-png.flaticon.com/512/2387/2387545.png" },
  { LabCode: "Physical_Science_Lab", Title: "Physical Science Lab", Logo: "https://cdn-icons-png.flaticon.com/512/5190/5190400.png" },
  { LabCode: "Mathematica", Title: "Mathematica", Logo: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTuK2WKVnV2T8VNKjR-MYRk5vNk4QSfEcPs_-ViXERfyw&s=10" },
  { LabCode: "Human_Biology", Title: "Human Biology", Logo: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRblfpKCWYmbtd8SsvLAl7E3Yczxhgvhn_t3GXCFqjRZbxecrUGRJzmMlo&s=10" },
  { LabCode: "Microbiology", Title: "Microbiology", Logo: "https://static.vecteezy.com/system/resources/previews/009/929/304/non_2x/microbiology-icon-logo-illustration-microscope-symbol-template-for-graphic-and-web-design-collection-free-vector.jpg" },
];

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "3306", 10),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  });

  try {
    console.log(`Target: ${process.env.DB_HOST || "localhost"} ${LABS}${DRY_RUN ? "  (DRY RUN)" : ""}`);

    const [columns] = await conn.query(`SHOW COLUMNS FROM ${LABS}`);
    const typeOf = (name) => String(columns.find((c) => c.Field === name)?.Type || "");
    if (!typeOf("AccessType") || !typeOf("CategoryId")) {
      throw new Error("labs.AccessType or labs.CategoryId is missing. Start the owner backend once (it adds them), then run this again.");
    }
    if (/^enum/i.test(typeOf("RuntimeType")) && !/'browser'/i.test(typeOf("RuntimeType"))) {
      throw new Error("labs.RuntimeType does not accept 'browser'. Run ignito_Experia_Main_Dashboard/Backend/database/009_lab_runtime_type.sql first.");
    }

    await conn.beginTransaction();

    const [[category]] = await conn.query(`SELECT CategoryId, IsActive FROM ${CATEGORIES} WHERE CategoryName = ?`, [CATEGORY]);
    let categoryId = category?.CategoryId;
    if (category) {
      console.log(`= category "${CATEGORY}" exists (id ${categoryId})`);
      if (!category.IsActive) console.warn(`! category "${CATEGORY}" is inactive: its labs will show as Uncategorized until it is activated in the Owner panel`);
    } else {
      const [res] = await conn.query(`INSERT INTO ${CATEGORIES} (CategoryName, DisplayOrder, IsActive) VALUES (?, 0, 1)`, [CATEGORY]);
      categoryId = res.insertId;
      console.log(`+ category "${CATEGORY}"`);
    }

    for (const lab of FREE_LABS) {
      const [[existing]] = await conn.query(`SELECT LabId, AccessType, Status, IsDeleted FROM ${LABS} WHERE LabCode = ?`, [lab.LabCode]);
      if (existing) {
        const visible = existing.AccessType === "FREE" && String(existing.Status).toLowerCase() === "active" && !Number(existing.IsDeleted);
        console.log(`= ${lab.LabCode} exists, unchanged (${existing.AccessType}, ${existing.Status}${Number(existing.IsDeleted) ? ", deleted" : ""})`);
        if (!visible) console.warn(`! ${lab.LabCode} will not show as a free lab until it is set to Free and active in the Owner panel`);
        continue;
      }
      await conn.query(`INSERT INTO ${LABS} SET ?`, [{
        ...lab,
        Subtitle: lab.Title,
        BaseTokenPrice: 100,
        AccessType: "FREE",
        Complexity: "Intermediate",
        Category: CATEGORY,
        CategoryId: categoryId,
        RuntimeType: "browser",
        DisplayOrder: 0,
        Status: "active",
        IsDeleted: 0,
      }]);
      console.log(`+ ${lab.LabCode}`);
    }

    if (DRY_RUN) {
      await conn.rollback();
      console.log("Dry run: nothing was saved.");
    } else {
      await conn.commit();
      console.log("Done.");
    }
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error("Failed:", err.message);
  process.exit(1);
});
