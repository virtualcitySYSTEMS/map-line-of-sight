import type { EditorSession } from '@vcmap/core';
import {
  CesiumMap,
  cursorMap,
  LayerState,
  SessionType,
  VcsEvent,
} from '@vcmap/core';
import type { VcsUiApp } from '@vcmap/ui';
import { nextTick, watch } from 'vue';
import type { LineOfSightPlugin } from './index.js';
import {
  determineIntersection,
  highlightStyleFunction,
  type LineOfSightFeature,
  type ViewpointAltitudeMode,
} from './setup.js';
import CreateLineInteraction from './createLineInteraction.js';
import { ensureWindowIsOpen } from './toolboxHelper.js';

export type CreateLineOfSightFeatureSession =
  EditorSession<SessionType.CREATE> & {
    altitudeMode: ViewpointAltitudeMode;
    offset: number;
  };

export async function startCreateLineOfSightSession(
  app: VcsUiApp,
  plugin: LineOfSightPlugin,
  altitudeMode?: ViewpointAltitudeMode,
  offset?: number,
): Promise<CreateLineOfSightFeatureSession> {
  if (!(app.maps.activeMap instanceof CesiumMap)) {
    throw new Error('Create LineOfSight session only works for Cesium map');
  }

  const { activeLineOfSightFeature, collectionComponent, lineOfSightLayer } =
    plugin;
  const windowId = collectionComponent.getEditorWindowId(
    activeLineOfSightFeature.value!,
  );
  app.windowManager.remove(windowId);
  activeLineOfSightFeature.value = undefined;

  await nextTick();
  const stopped = new VcsEvent<void>();
  const interaction = new CreateLineInteraction(altitudeMode, offset);

  let stop = (): void => {};
  const listener = app.maps.eventHandler.addExclusiveInteraction(
    interaction,
    () => {
      stop();
    },
  );
  const layerStateListener = lineOfSightLayer.stateChanged.addEventListener(
    (layerState) => {
      // layer listens on map change and is deactivated when any other map than Cesium is active
      if (layerState === LayerState.INACTIVE) {
        stop();
      }
    },
  );

  if (app.maps.target) {
    app.maps.target.style.cursor = cursorMap.select;
  }

  const removeInteraction = (): void => {
    listener();
    interaction.destroy();
    if (app.maps.target) {
      app.maps.target.style.cursor = cursorMap.auto;
    }
  };

  let activeLineOfSightFeatureListener = (): void => {};
  let featureInProgress: LineOfSightFeature | undefined;
  stop = (): void => {
    activeLineOfSightFeatureListener();
    removeInteraction();
    layerStateListener();
    if (featureInProgress) {
      lineOfSightLayer.removeFeaturesById([featureInProgress.getId()!]);
      featureInProgress.dispose();
      featureInProgress = undefined;
    }
    plugin.editorSession.value = undefined;
    app.windowManager.remove(
      collectionComponent.getEditorWindowId(activeLineOfSightFeature.value!),
    );
    stopped.raiseEvent();
  };

  activeLineOfSightFeatureListener = watch(activeLineOfSightFeature, () => {
    stop();
  });

  interaction.viewpointSet.addEventListener((feature) => {
    // @ts-expect-error{Type 'FeatureLike' is not assignable to type 'Feature<LineString>'.}
    feature.setStyle(highlightStyleFunction);
    lineOfSightLayer.addFeatures([feature]);
    featureInProgress = feature as LineOfSightFeature;
  });

  interaction.finished.addEventListener((feature) => {
    activeLineOfSightFeature.value = feature as LineOfSightFeature;
    featureInProgress = undefined;
    if (app.maps.activeMap instanceof CesiumMap) {
      feature.set(
        'intersection',
        determineIntersection(
          app.maps.activeMap,
          lineOfSightLayer,
          feature as LineOfSightFeature,
        ),
      );
    }
    removeInteraction();
    stop();
    ensureWindowIsOpen(
      app,
      collectionComponent,
      activeLineOfSightFeature.value,
    );
  });

  return {
    type: SessionType.CREATE,
    set altitudeMode(value: ViewpointAltitudeMode) {
      interaction.viewpointAltitudeMode = value;
    },
    get altitudeMode(): ViewpointAltitudeMode {
      return interaction.viewpointAltitudeMode;
    },
    set offset(value: number) {
      interaction.offset = value;
    },
    get offset(): number {
      return interaction.offset;
    },
    stopped,
    stop(): void {
      stop();
    },
  };
}
