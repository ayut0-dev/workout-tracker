import { defineConfig } from "vitest/config";

export default defineConfig({
	// So a test can read the 3D body file with `?inline`.
	assetsInclude: ["**/*.bin"],
	test: {
		include: ["src/**/*.test.ts", "worker/src/**/*.test.ts"],
		environment: "node",
	},
});
