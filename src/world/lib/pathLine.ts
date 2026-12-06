/** Centre line of the main valley path at a given z (shared by the terrain and the trails) */
export const pathX = (z: number) => Math.sin(z * 0.011) * 22 + Math.sin(z * 0.031 + 1.3) * 6;
