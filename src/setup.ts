import {
  cartesianToMercator,
  CesiumMap,
  LayerState,
  markVolatile,
  mercatorProjection,
  mercatorToCartesian,
  VectorLayer,
} from '@vcmap/core';
import type { EditorCollectionComponentClass, VcsUiApp } from '@vcmap/ui';
import { getLogger } from '@vcsuite/logger';
import type Feature from 'ol/Feature';
import { LineString, Point } from 'ol/geom.js';
import { unByKey } from 'ol/Observable';
import type { Coordinate } from 'ol/coordinate';
import type { StyleFunction } from 'ol/style/Style';
import type { ShallowRef } from 'vue';
import { shallowRef, watch } from 'vue';
import { Stroke, Style, Icon } from 'ol/style.js';
import type {
  Scene,
  PrimitiveCollection,
  BillboardCollection,
  Primitive,
  Billboard,
} from '@vcmap-cesium/engine';
import { Cartesian3, Ray } from '@vcmap-cesium/engine';
import { name } from '../package.json';

export type ViewpointAltitudeMode = 'absolute' | 'offset';

export type LineOfSightProperties = {
  title: string;
  // eslint-disable-next-line @typescript-eslint/naming-convention
  viewpoint_altitudeMode: ViewpointAltitudeMode;
  // eslint-disable-next-line @typescript-eslint/naming-convention
  viewpoint_offset: number;
  olcs_altitudeMode: 'absolute';
  intersection?: Coordinate;
};
export type LineOfSightFeature = Feature<LineString>;

export const defaultViewpointValues: {
  altitudeMode: ViewpointAltitudeMode;
  offset: number;
} = {
  altitudeMode: 'offset',
  offset: 1.6,
};

export function lineStyleFunction(feature: Feature): Style[] {
  const firstLine = new Style({
    stroke: new Stroke({
      color: [10, 255, 10, 1],
      width: 1.25,
    }),
  });
  const styles = [firstLine];

  const geometry = feature.getGeometry();
  if (!(geometry instanceof LineString)) {
    return styles;
  }
  const intersection = feature.get('intersection');
  if (geometry && intersection) {
    firstLine.setGeometry(
      new LineString([geometry.getCoordinates()[0], intersection]),
    );
    const secondLine = new Style({
      stroke: new Stroke({
        color: [255, 50, 50, 1],
        width: 1.25,
      }),
      geometry: new LineString([intersection, geometry.getCoordinates()[1]]),
    });
    styles.push(secondLine);
  }
  return styles;
}

export function highlightStyleFunction(feature: Feature): Style[] {
  const geometry = feature.getGeometry();
  if (!(geometry instanceof LineString)) {
    return [];
  }

  const viewpoint = new Style({
    image: new Icon({
      src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAA/ElEQVRIS+2VYQ0CMQyF7xyAA3AACjgJSDgUAAoAB6AAHCABUABSkMB7yZYszUHX/llC1mTZ7W7rt77rurYpZG0hbuMFj7DhDo39xbN5D5iwG9osAN/ox1a4B9wDchagLcZHC9wDXgJwFZCVVXIPeEjqKcCUPNs84Oh8Ex6YXCYo13nAjDgmVtzEywq3gncAMFLCpe3x4pCrtQXMKJ+K4zm+M3rVLOAe3uQxkoDs7K7gX/+mSj2kzn8lFyOcoK1DEUkj5s10CtUrq3xajlMEsXqxSqVmqlpcWMFqjcWEKjVVqsml5ornOHXwuhCeHxjfVVoywQO2+P86txj4A5HGNh+APwx4AAAAAElFTkSuQmCC',
    }),
    geometry: geometry ? new Point(geometry.getCoordinates()[0]) : undefined,
  });
  const target = new Style({
    image: new Icon({
      src: 'data:image/png;base64,\n\tiVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAGXRFWHRTb2Z0\n\td2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAyZpVFh0WE1MOmNvbS5hZG9i\n\tZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2Vo\n\taUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6\n\tbnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDUuNi1jMTM4IDc5\n\tLjE1OTgyNCwgMjAxNi8wOS8xNC0wMTowOTowMSAgICAgICAgIj4gPHJkZjpS\n\tREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJk\n\tZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIg\n\teG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiB4bWxu\n\tczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1s\n\tbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9S\n\tZXNvdXJjZVJlZiMiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9w\n\tIENDIDIwMTcgKFdpbmRvd3MpIiB4bXBNTTpJbnN0YW5jZUlEPSJ4bXAuaWlk\n\tOkFDN0M0MEFGOEZFQTExRTg5QjBDQ0NCMTJDOTk4NkYwIiB4bXBNTTpEb2N1\n\tbWVudElEPSJ4bXAuZGlkOkFDN0M0MEIwOEZFQTExRTg5QjBDQ0NCMTJDOTk4\n\tNkYwIj4gPHhtcE1NOkRlcml2ZWRGcm9tIHN0UmVmOmluc3RhbmNlSUQ9Inht\n\tcC5paWQ6QUM3QzQwQUQ4RkVBMTFFODlCMENDQ0IxMkM5OTg2RjAiIHN0UmVm\n\tOmRvY3VtZW50SUQ9InhtcC5kaWQ6QUM3QzQwQUU4RkVBMTFFODlCMENDQ0Ix\n\tMkM5OTg2RjAiLz4gPC9yZGY6RGVzY3JpcHRpb24+IDwvcmRmOlJERj4gPC94\n\tOnhtcG1ldGE+IDw/eHBhY2tldCBlbmQ9InIiPz5AejVAAAABI0lEQVR42uyW\n\t0Q2DIBCGi+kCrMAKrkBHYAVXYIWu4Ap2hDqCjlBH0BHokfBwIYoc0PrCJX+s\n\tMfz3ccr1mDHmdmXcUxYxxlq4SCcbM2gBvWBDG8nMViBWEDbx2y470ArSJE9C\n\tcuUSmAhZSF4MwO189RIo96w7gigJ8EHGNqEA9REV0dkA3g6HnWqEtJYAGJCh\n\tOPkI96RC/k3EQWnRUePo6MWGCD1sCAabA6CGzAXAlXgmACy5ALO7cvQ6LgFI\n\tjTGrFbt3aBI1lWpEfSKALAXAvW4YI136z8hCTCWTkwAQiA60YtslW4ofS52I\n\tYCiRXpecycMIsRH50aHf6qzlHm4kowL+wgd4jf+sQJGoABWgAlSAHIDt5P7n\n\trVjgiRl8kka3rwADAMwaCzW8j1/1AAAAAElFTkSuQmCC',
    }),
    geometry: geometry?.getCoordinates()[1]
      ? new Point(geometry.getCoordinates()[1])
      : undefined,
  });

  const lineStyles = lineStyleFunction(feature);
  const styles = [...lineStyles, viewpoint, target];

  return styles;
}

type Intersection = {
  position: Cartesian3;
  object: object;
  exclude?: boolean;
};

type RayScene = Scene & {
  pickFromRay(
    ray: Ray,
    objectsToExclude?: object[],
    width?: number,
  ): Intersection;
};

export function determineIntersection(
  map: CesiumMap,
  layer: VectorLayer,
  lineOfSight: LineOfSightFeature,
): Coordinate | undefined {
  const scene = map.getScene() as RayScene | undefined;
  const coordinates = lineOfSight.getGeometry()?.getCoordinates();
  let intersection: Intersection | undefined;
  if (coordinates) {
    const viewpoint = mercatorToCartesian(coordinates[0]);
    const target = mercatorToCartesian(coordinates[1]);

    const direction = Cartesian3.subtract(target, viewpoint, new Cartesian3());
    const ray = new Ray(viewpoint, direction);

    const rootCollection: PrimitiveCollection =
      // @ts-expect-error {Property '_rootCollection' does not exist on type 'VectorObliqueImpl'.}
      // eslint-disable-next-line no-underscore-dangle
      layer.getImplementationsForMap(map)[0]._rootCollection;

    const primitiveCollection = rootCollection.get(0) as PrimitiveCollection;
    const billboardCollection = rootCollection.get(2) as BillboardCollection;

    const primitives: (Primitive | Billboard)[] = [];
    for (let i = 0; i < primitiveCollection.length; i++) {
      primitives.push(primitiveCollection.get(i));
    }
    for (let i = 0; i < billboardCollection.length; i++) {
      primitives.push(billboardCollection.get(i));
    }

    intersection = scene?.pickFromRay(ray, primitives);

    if (intersection?.position) {
      const intersectionDistance = Cartesian3.distance(
        viewpoint,
        intersection.position,
      );
      const lineLength = Cartesian3.distance(viewpoint, target);

      if (intersectionDistance < lineLength) {
        return cartesianToMercator(intersection.position);
      }
    }
  }
  return undefined;
}

export function isValidLineOfSightObject(
  feature?: Feature,
): feature is LineOfSightFeature {
  const geometry = feature?.getGeometry();
  return !!geometry && geometry.getType() === 'LineString';
}

function addFeatureListeners(line: LineOfSightFeature): () => void {
  const listenerKeys = [
    line.on('propertychange', (event) => {
      const { key, oldValue } = event;
      if (key === 'viewpoint_altitudeMode') {
        if (line.get(key) === 'absolute' && oldValue === 'offset') {
          const coords = line.getGeometry()!.getCoordinates();
          coords[0][2] -= line.get('viewpoint_offset');
          line.getGeometry()?.setCoordinates(coords);
        } else if (line.get(key) === 'offset' && oldValue === 'absolute') {
          const coords = line.getGeometry()!.getCoordinates();
          coords[0][2] += line.get('viewpoint_offset') as number;
          line.getGeometry()?.setCoordinates(coords);
        }
      } else if (
        key === 'viewpoint_offset' &&
        line.get('viewpoint_altitudeMode') === 'offset'
      ) {
        const coords = line.getGeometry()!.getCoordinates();
        coords[0][2] += line.get(key) - oldValue;
        line.getGeometry()?.setCoordinates(coords);
      }
    }),
  ];

  return () => {
    listenerKeys.forEach((key) => {
      unByKey(key);
    });
  };
}

export async function setupLineOfSightLayer(
  app: VcsUiApp,
): Promise<{ destroy: () => void; layer: VectorLayer }> {
  const layer = new VectorLayer({
    projection: mercatorProjection.toJSON(),
    name: 'line-of-sight-layer',
  });
  markVolatile(layer);
  layer.setStyle(lineStyleFunction as StyleFunction);
  await layer.activate();
  app.layers.add(layer);
  const featureListeners = new Map<LineOfSightFeature, () => void>();
  const source = layer.getSource();
  const layerListeners = [
    source.on('addfeature', ({ feature }) => {
      if (!isValidLineOfSightObject(feature)) {
        if (feature) {
          layer.removeFeaturesById([feature.getId()!]);
          getLogger(name).warning(
            'feature no valid LineOfSight feature, therefore removed.',
          );
        }
        return;
      }

      if (!feature.getProperty('viewpoint_altitudeMode')) {
        feature.setProperties({
          olcs_altitudeMode: 'absolute',
          // eslint-disable-next-line @typescript-eslint/naming-convention
          viewpoint_altitudeMode: defaultViewpointValues.altitudeMode,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          viewpoint_offset: defaultViewpointValues.offset,
        });
      }
      featureListeners.set(feature, addFeatureListeners(feature));
    }),
    source.on('removefeature', ({ feature }) => {
      if (feature) {
        featureListeners.get(feature as LineOfSightFeature)?.();
        featureListeners.delete(feature as LineOfSightFeature);
      }
    }),
  ];

  const mapWatcher = app.maps.mapActivated.addEventListener(async (map) => {
    if (!(map instanceof CesiumMap)) {
      layer.deactivate();
    } else {
      await layer.activate();
    }
  });

  return {
    layer,
    destroy(): void {
      unByKey(layerListeners);
      featureListeners.forEach((cb) => {
        cb();
      });
      featureListeners.clear();
      app.layers.remove(layer);
      layer.destroy();
      mapWatcher();
    },
  };
}

export function createActiveLineOfSightFeature(
  app: VcsUiApp,
  collectionComponent: EditorCollectionComponentClass<LineOfSightFeature>,
  layer: VectorLayer,
): {
  activeLineOfSightFeature: ShallowRef<LineOfSightFeature | undefined>;
  destroy: () => void;
} {
  const activeLineOfSightFeature = shallowRef<LineOfSightFeature | undefined>();
  const activeWatcher = watch(activeLineOfSightFeature, (_c, previous) => {
    if (previous) {
      if (collectionComponent.collection.has(previous)) {
        const listItem = collectionComponent.getListItemForItem(previous);
        if (
          listItem &&
          collectionComponent.selection.value.includes(listItem) &&
          collectionComponent.selection.value.length === 1
        ) {
          collectionComponent.selection.value = [];
        }
      } else {
        layer.removeFeaturesById([previous.getId()!]);
      }
    }
  });

  const selectionWatcher = watch(
    collectionComponent.selection,
    (selection, prevSelection) => {
      if (
        (selection.length > 1 || !selection.length) &&
        activeLineOfSightFeature.value
      ) {
        activeLineOfSightFeature.value = undefined;
      }

      prevSelection.forEach((listItem) => {
        const feature = collectionComponent.collection.getByKey(listItem.name);
        feature?.setStyle();
      });
      selection.forEach((listItem) => {
        layer.featureVisibility.showObjects([listItem.name]);
        collectionComponent.collection
          .getByKey(listItem.name)
          ?.setStyle(highlightStyleFunction as StyleFunction);
      });
    },
  );

  const removedListener =
    collectionComponent.collection.removed.addEventListener((removed) => {
      if (activeLineOfSightFeature.value === removed) {
        activeLineOfSightFeature.value = undefined;
      }
    });

  const layerStateListener = layer.stateChanged.addEventListener(
    (layerState) => {
      if (layerState !== LayerState.ACTIVE && activeLineOfSightFeature.value) {
        app.windowManager.remove(
          collectionComponent.getEditorWindowId(activeLineOfSightFeature.value),
        );
        activeLineOfSightFeature.value = undefined;
      }
    },
  );

  return {
    activeLineOfSightFeature,
    destroy(): void {
      removedListener();
      activeWatcher();
      selectionWatcher();
      layerStateListener();
      activeLineOfSightFeature.value?.dispose();
      activeLineOfSightFeature.value = undefined;
    },
  };
}
