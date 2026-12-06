import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WORLD_ENABLED } from "./config";
import WorldLoader from "./components/WorldLoader";

// Each route is its own chunk: /simple never downloads the 3D world (or three.js)
const SimplePage = lazy(() => import("./pages/SimplePage"));
const World = lazy(() => import("./world/World"));

const RouteFallback: React.FC = () => <div className="route-fallback" aria-busy="true" />;

const App: React.FC = () => (
	<BrowserRouter>
		<Suspense fallback={<RouteFallback />}>
			<Routes>
				<Route
					path="/"
					element={
						WORLD_ENABLED ? (
							// While the world's code downloads, its own loading screen shows
							<Suspense fallback={<WorldLoader />}>
								<World />
							</Suspense>
						) : (
							<SimplePage />
						)
					}
				/>
				<Route path="/simple" element={<SimplePage />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Routes>
		</Suspense>
	</BrowserRouter>
);

export default App;
