import type {
  VcsPlugin,
  VcsUiApp,
  EditorCollectionComponentClass,
} from '@vcmap/ui';
import type { VcsMap, VectorLayer, VisualisationType } from '@vcmap/core';
import { CesiumMap, moduleIdSymbol } from '@vcmap/core';
import type { ShallowRef } from 'vue';
import { shallowRef } from 'vue';
import type { Coordinate } from 'ol/coordinate';
import type { StyleFunction } from 'ol/style/Style';
import { name, version, mapVersion } from '../package.json';
import {
  createActiveLineOfSightFeature,
  defaultViewpointValues,
  highlightStyleFunction,
  setupLineOfSightLayer,
  type LineOfSightFeature,
  type ViewpointAltitudeMode,
} from './setup.js';
import {
  startCreateLineOfSightSession,
  type CreateLineOfSightFeatureSession,
} from './createSession.js';
import LineOfSightCategory, { createCategory } from './LineOfSightCategory.js';
import { addToolButtons, ensureWindowIsOpen } from './toolboxHelper.js';
import { createLineOfSightFeature } from './createLineInteraction.js';

type PluginConfig = Record<never, never>;
type PluginState = {
  c?: Coordinate[];
  o?: number;
  i?: Coordinate;
};

export type LineOfSightPlugin = VcsPlugin<PluginConfig, PluginState> & {
  readonly lineOfSightLayer: VectorLayer;
  readonly collectionComponent: EditorCollectionComponentClass<LineOfSightFeature>;
  readonly activeLineOfSightFeature: ShallowRef<LineOfSightFeature | undefined>;
  readonly editorSession: ShallowRef<
    CreateLineOfSightFeatureSession | undefined
  >;
  startCreateLineOfSightSession(
    altitudeMode?: ViewpointAltitudeMode,
    offset?: number,
  ): Promise<void>;
};

export default function plugin(): LineOfSightPlugin {
  let collectionComponent:
    | EditorCollectionComponentClass<LineOfSightFeature>
    | undefined;
  let app: VcsUiApp | undefined;
  let lineOfSightLayer: VectorLayer | undefined;
  let activeLineOfSightFeature = shallowRef<LineOfSightFeature | undefined>();
  const editorSession = shallowRef<
    CreateLineOfSightFeatureSession | undefined
  >();
  let destroy = (): void => {};

  return {
    get name(): string {
      return name;
    },
    get version(): string {
      return version;
    },
    get mapVersion(): string {
      return mapVersion;
    },
    get activeLineOfSightFeature(): ShallowRef<LineOfSightFeature | undefined> {
      return activeLineOfSightFeature;
    },
    get lineOfSightLayer(): VectorLayer {
      if (!lineOfSightLayer) {
        throw new Error('line-of-sight plugin not yet initialized');
      }
      return lineOfSightLayer;
    },
    get editorSession(): ShallowRef<
      CreateLineOfSightFeatureSession | undefined
    > {
      return editorSession;
    },
    get collectionComponent(): EditorCollectionComponentClass<LineOfSightFeature> {
      if (!collectionComponent) {
        throw new Error('line-of-sight plugin not yet initialized');
      }
      return collectionComponent;
    },
    async initialize(
      vcsUiApp: VcsUiApp,
      state: PluginState | undefined,
    ): Promise<void> {
      app = vcsUiApp;
      const layerHelper = await setupLineOfSightLayer(app);
      lineOfSightLayer = layerHelper.layer;
      app.categoryClassRegistry.registerClass(
        this[moduleIdSymbol],
        LineOfSightCategory.className,
        LineOfSightCategory,
      );
      const categoryHelper = await createCategory(app, this);
      ({ collectionComponent } = categoryHelper);
      const activeRef = createActiveLineOfSightFeature(
        app,
        collectionComponent,
        lineOfSightLayer,
      );
      ({ activeLineOfSightFeature } = activeRef);

      const destroyToolbox = addToolButtons(app, this);

      let mapActivatedListener: (() => void) | undefined;
      function addStateFeature(map: VcsMap<VisualisationType>): void {
        if (
          map instanceof CesiumMap &&
          state?.c &&
          lineOfSightLayer &&
          activeLineOfSightFeature
        ) {
          const altitudeMode = state.o ? 'offset' : 'absolute';
          const offest = state.o || defaultViewpointValues.offset;
          const feature = createLineOfSightFeature(
            state.c,
            altitudeMode,
            offest,
          );
          if (state.i) {
            feature.set('intersection', state.i);
          }
          lineOfSightLayer.addFeatures([feature]);

          if (feature?.getId()) {
            activeLineOfSightFeature.value = lineOfSightLayer.getFeatureById(
              feature.getId()!,
            ) as LineOfSightFeature;
            feature.setStyle(highlightStyleFunction as StyleFunction);
          }
        }
      }

      const { activeMap } = vcsUiApp.maps;
      if (activeMap) {
        addStateFeature(activeMap);
      } else if (state?.c) {
        mapActivatedListener = vcsUiApp.maps.mapActivated.addEventListener(
          (map) => {
            editorSession.value?.stop();
            addStateFeature(map);
            mapActivatedListener?.();
          },
        );
      }

      destroy = (): void => {
        activeRef.destroy();
        editorSession.value?.stop();
        categoryHelper.destroy();
        destroyToolbox();
        layerHelper.destroy();
        mapActivatedListener?.();
      };
    },
    async startCreateLineOfSightSession(
      altitudeMode?: ViewpointAltitudeMode,
      offset?: number,
    ): Promise<void> {
      if (app && collectionComponent) {
        editorSession.value = await startCreateLineOfSightSession(
          app,
          this,
          altitudeMode,
          offset,
        );
        ensureWindowIsOpen(app, collectionComponent);
      } else {
        throw new Error('line-of-sight plugin not yet initialized');
      }
    },
    getState(): PluginState {
      const state: PluginState = {};
      const feature = activeLineOfSightFeature?.value;
      if (feature) {
        state.c = feature.getGeometry()!.getCoordinates();
        if (feature.get('viewpoint_altitudeMode') === 'offset') {
          state.o = feature.get('viewpoint_offset');
        }
        if (feature.get('intersection')) {
          state.i = feature.get('intersection');
        }
      }
      return state;
    },
    destroy(): void {
      destroy();
    },
    i18n: {
      en: {
        lineOfSight: {
          lineOfSight: 'Create line of sight',
          linesOfSight: 'Lines of sight',
          create: 'Create line of sight',
          temporary: 'Temporary line of sight',
          viewpoint: 'Viewpoint',
          target: 'Target',
          new: 'New',
          addToMyWorkspace: 'Add to My Workspace',
          jumpToViewpoint: 'Jump to viewpoint',
          returnToViewpoint: 'Return to previous viewpoint',
          cancel: 'Cancel',
          absolute: 'Absolute',
          offset: 'Offset',
          zoomTo: 'Zoom to item',
          createHelp:
            'Click the map twice: First click places the origin (viewpoint), second click defines the target position that sets the viewing direction.',
          hasOffset: 'Add observer offset',
          position: 'Position',
          refresh: 'Recalculate intersection',
        },
      },
      de: {
        lineOfSight: {
          lineOfSight: 'Sichtachse erstellen',
          linesOfSight: 'Sichtachsen',
          create: 'Erzeuge Sichtachse',
          temporary: 'Temporäre Sichtachse',
          viewpoint: 'Standpunkt',
          target: 'Ziel',
          new: 'Neu',
          addToMyWorkspace: 'Zu Mein Arbeitsbereich hinzufügen',
          jumpToViewpoint: 'Zu Standpunkt springen',
          returnToViewpoint: 'Zu vorherigem Standpunkt zurück springen',
          cancel: 'Abbrechen',
          absolute: 'Absolut',
          offset: 'Versatz',
          zoomTo: 'Auf Element zoomen',
          createHelp:
            'Klicken Sie zweimal in die Karte: Der erste Klick setzt den Ursprung (Standpunkt), der zweite Klick definiert die Zielposition, die die Blickrichtung festlegt.',
          hasOffset: 'Beobachter-Versatz hinzufügen',
          position: 'Position',
          refresh: 'Schnittpunkt neu berechnen',
        },
      },
    },
  };
}
