/**
 * The 3D world is opt-in until it's finished: always on in `npm run dev`,
 * and in production only when the build sets VITE_WORLD=on.
 * While it's off, "/" shows the simple portfolio.
 */
export const WORLD_ENABLED = import.meta.env.DEV || import.meta.env.VITE_WORLD === "on";
