import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
	plugins: [react()],
	server: {
		port: 3000,
		// The contact form posts to the Express server (npm run server)
		proxy: { "/api": "http://localhost:3001" },
	},
	build: {
		// Same folder CRA used, so the Render publish directory stays the same
		outDir: "build",
		chunkSizeWarningLimit: 900,
	},
});
