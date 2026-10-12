const { spawnSync } = require("child_process");
const path = require("path");

const parseWorkbook = (filePath) => {
  if (!filePath) throw new Error("Workbook path is required.");

  const scriptPath = path.join(__dirname, "parse_excel.py");
  const result = spawnSync("python", [scriptPath, filePath], {
    encoding: "utf8",
    maxBuffer: 25 * 1024 * 1024,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(result.stderr || "Excel parser failed.");
  }

  try {
    return JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(`Excel parser returned invalid JSON: ${error.message}`);
  }
};

module.exports = { parseWorkbook };
