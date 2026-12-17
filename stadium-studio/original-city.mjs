import * as T from 'three';
import { buildCity } from './original-city-source.ts';

// Canonical dimensions: the original asphalt texture has baked markings and shadows.
export const ORIGINAL_CITY = Object.freeze({length: 32, width: 16.2, goalWidth: 4.46, goalHeight: 2});
export async function createOriginalCity() {
  const stage = new T.Scene();
  const {length, width, goalWidth, goalHeight} = ORIGINAL_CITY;
  await buildCity(stage, length / 2, width / 2, goalWidth / 2, goalHeight);
  const group = new T.Group();
  group.name = 'City de quartier • décor original';
  const sky = stage.getObjectByName('Fin de journée');
  const lights = stage.children.filter(x => x.isLight);
  group.add(...stage.children.slice());
  let disposed = false;
  return {group, sky, lights, background: stage.background, fog: stage.fog, dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    const resources = new Set();
    group.traverse(object => {
      if (object.isInstancedMesh) object.dispose();
      if (object.shadow?.dispose) object.shadow.dispose();
      if (object.geometry) resources.add(object.geometry);
      for (const material of [].concat(object.material ?? [])) {
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    });
    resources.forEach(resource => resource.dispose());
    group.clear();
  }};
}
