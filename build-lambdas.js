const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const srcDir = path.join(__dirname, "src/api");
const distDir = path.join(__dirname, "dist/api");

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

// Bundle each Lambda
fs.readdirSync(srcDir).forEach((lambdaName) => {
    const lambdaPath = path.join(srcDir, lambdaName, "index.ts");
    const outDir = path.join(distDir, lambdaName);

    if (fs.existsSync(lambdaPath)) {
        esbuild.buildSync({
            entryPoints: [lambdaPath],
            bundle: true,
            platform: "node",
            target: "node18",
            outdir: outDir,
        });

        console.log(`Built: ${lambdaName}`);
    }
});
