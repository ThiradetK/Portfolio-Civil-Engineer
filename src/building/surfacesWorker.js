import { buffersOf } from "./pack.js";
import { makeSurfaces } from "./surfaces.js";

const surfaces = makeSurfaces();
self.postMessage(surfaces, surfaces.flatMap(buffersOf));
