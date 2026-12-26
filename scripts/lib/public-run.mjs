// This repository is public, so anything a GitHub Actions job prints (log, step
// summary, issue) is readable by anyone. Reports use this to withhold sales,
// commission and visitor figures there. Run the same script outside Actions to
// see the full report.
export const isPublicRun = (env = process.env) => env.GITHUB_ACTIONS === "true";

export const WITHHELD = "Figures are not published here because this repository is public. Run the script outside GitHub Actions to see them.";
