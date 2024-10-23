import type { VectorLayer } from '@vcmap/core';
import {
  Category,
  CesiumMap,
  FeatureVisibilityAction,
  LayerState,
  parseGeoJSON,
  writeGeoJSON,
  writeGeoJSONFeature,
} from '@vcmap/core';
import { reactive } from 'vue';
import type {
  EditorCollectionComponentClass,
  MappingFunction,
  OwnedAction,
  VcsAction,
  VcsUiApp,
} from '@vcmap/ui';
import {
  createListExportAction,
  createListImportAction,
  createSupportedMapMappingFunction,
  createZoomToFeatureAction,
  downloadText,
  importIntoLayer,
  makeEditorCollectionComponentClass,
} from '@vcmap/ui';
import type Feature from 'ol/Feature.js';
import { unByKey } from 'ol/Observable.js';
import { getLogger } from '@vcsuite/logger';
import type { LineOfSightFeature, LineOfSightProperties } from './setup.js';
import { determineIntersection, isValidLineOfSightObject } from './setup.js';
import { name } from '../package.json';
import type { LineOfSightPlugin } from './index.js';
import { createWindowComponentOptions } from './toolboxHelper.js';

export default class LineOfSightCategory extends Category<LineOfSightFeature> {
  static get className(): string {
    return 'LineOfSightCategory';
  }

  // eslint-disable-next-line class-methods-use-this
  protected _serializeItem(item: LineOfSightFeature): object {
    return writeGeoJSONFeature(item, {
      asObject: true,
      writeId: true,
    }) as object;
  }

  // eslint-disable-next-line class-methods-use-this
  protected _deserializeItem(config: object): Promise<LineOfSightFeature> {
    const [item] = parseGeoJSON(config).features;
    if (isValidLineOfSightObject(item)) {
      return Promise.resolve(item);
    }
    return Promise.reject(new Error('could not deserialize item'));
  }
}

export function createTitle(collectionFeatures: LineOfSightFeature[]): string {
  let title: string | undefined;
  let count = 0;

  const currentNames = new Set(
    collectionFeatures.map((object) => object.get('title') as string),
  );

  while (!title) {
    count += 1;
    if (!currentNames.has(`lineOfSight-${count}`)) {
      title = `lineOfSight-${count}`;
    }
  }

  return title;
}

type VisibilityState = 'visible' | 'hidden' | 'indeterminate';

const visibilityIcons: Record<VisibilityState, string> = {
  visible: '$vcsCheckboxChecked',
  indeterminate: '$vcsCheckboxIndeterminate',
  hidden: '$vcsCheckbox',
};

function getGlobalVisibilityState(layer: VectorLayer): VisibilityState {
  const { hiddenObjects } = layer.featureVisibility;
  const features = layer.getFeatures();
  const hiddenFeatures = features.filter(
    (feature) => hiddenObjects[feature.getId()!],
  );
  if (hiddenFeatures.length === features.length) {
    return 'hidden';
  } else if (hiddenFeatures.length === 0) {
    return 'visible';
  } else {
    return 'indeterminate';
  }
}

function createVisibilityAction(
  item: LineOfSightFeature,
  app: VcsUiApp,
  layer: VectorLayer,
): {
  action: VcsAction;
  destroy: () => void;
} {
  function getState(): VisibilityState {
    return layer.featureVisibility.hiddenObjects[item.getId()!]
      ? 'hidden'
      : 'visible';
  }

  let state: VisibilityState = getState();

  const action: VcsAction = reactive({
    name: 'visibilityAction',
    icon: visibilityIcons[state],
    callback(): void {
      if (state === 'visible') {
        layer.featureVisibility.hideObjects([item.getId()!]);
      } else {
        layer.featureVisibility.showObjects([item.getId()!]);
        if (app.maps.activeMap instanceof CesiumMap) {
          item.set(
            'intersection',
            determineIntersection(app.maps.activeMap, layer, item),
          );
        }
      }
    },
  });

  const visibilityListener = layer.featureVisibility.changed.addEventListener(
    (event) => {
      if (
        (event.action === FeatureVisibilityAction.HIDE ||
          event.action === FeatureVisibilityAction.SHOW) &&
        event.ids.some((id) => id === item.getId())
      ) {
        state = getState();
        action.icon = visibilityIcons[state];
      }
    },
  );

  return {
    action,
    destroy(): void {
      visibilityListener();
    },
  };
}

function createGlobalVisibilityAction(
  app: VcsUiApp,
  layer: VectorLayer,
): {
  action: OwnedAction;
  destroy: () => void;
} {
  let state = getGlobalVisibilityState(layer);

  const action: VcsAction = reactive({
    name: 'globalVisibilityAction',
    icon: visibilityIcons[state],
    callback() {
      if (state === 'visible') {
        layer.featureVisibility.hideObjects(
          layer.getFeatures().map((f) => f.getId()!),
        );
      } else {
        layer.featureVisibility.clearHiddenObjects();
        const { activeMap } = app.maps;
        if (activeMap instanceof CesiumMap) {
          layer.getFeatures().forEach((f) => {
            f.set(
              'intersection',
              determineIntersection(activeMap, layer, f as LineOfSightFeature),
            );
          });
        }
      }
    },
  });

  function updateAction(): void {
    state = getGlobalVisibilityState(layer);
    action.icon = visibilityIcons[state];
  }

  const visibilityListener = layer.featureVisibility.changed.addEventListener(
    (event) => {
      if (
        event.action === FeatureVisibilityAction.HIDE ||
        event.action === FeatureVisibilityAction.SHOW
      ) {
        updateAction();
      }
    },
  );

  const layerStateListener = layer.stateChanged.addEventListener(
    (layerState) => {
      if (layerState === LayerState.ACTIVE) {
        action.disabled = false;
      } else {
        action.disabled = true;
      }
    },
  );

  const eventKeys = [
    layer.source.on('addfeature', updateAction),
    layer.source.on('removefeature', updateAction),
  ];

  return {
    action: {
      action,
      owner: name,
    },
    destroy(): void {
      visibilityListener();
      eventKeys.forEach((key) => unByKey(key));
      layerStateListener();
    },
  };
}

export async function createCategory(
  app: VcsUiApp,
  plugin: LineOfSightPlugin,
): Promise<{
  collectionComponent: EditorCollectionComponentClass<LineOfSightFeature>;
  destroy: () => void;
}> {
  const layer = plugin.lineOfSightLayer;
  const { collectionComponent } =
    await app.categoryManager.requestCategory<LineOfSightFeature>(
      {
        type: LineOfSightCategory.className,
        name: 'LineOfSight',
        title: 'lineOfSight.linesOfSight',
        keyProperty: 'id_' as keyof LineOfSightFeature,
      },
      name,
      {
        selectable: true,
        renamable: true,
        removable: true,
      },
    );
  const { collection } = collectionComponent;
  collectionComponent.addItemMapping({
    mappingFunction: createSupportedMapMappingFunction(
      [CesiumMap.className],
      app.maps,
    ),
    owner: name,
  });

  const itemMappingFunction: MappingFunction<LineOfSightFeature> = (
    item,
    _c,
    listItem,
  ) => {
    const props = item.getProperties() as LineOfSightProperties;
    listItem.title = props.title;

    listItem.titleChanged = (title: string): void => {
      item.set('title', title);
      listItem.title = title;
    };

    const { action: visibilityAction, destroy } = createVisibilityAction(
      item,
      app,
      layer,
    );

    const zoomAction = createZoomToFeatureAction(
      { name: 'lineOfSight.zoomTo' },
      item,
      app.maps,
    );
    if (zoomAction) {
      listItem.actions.push(zoomAction);
    }

    listItem.actions.push(visibilityAction);
    listItem.destroyFunctions.push(destroy);
  };

  app.categoryManager.addMappingFunction(
    () => true,
    itemMappingFunction,
    name,
    [collectionComponent.id],
  );

  const { action: exportAction, destroy: destroyExportAction } =
    createListExportAction(
      collectionComponent.selection,
      () => {
        const features = collectionComponent.selection.value
          .map((item) => collectionComponent.collection.getByKey(item.name))
          .filter((object): object is LineOfSightFeature => !!object);

        const text = writeGeoJSON({ features }, { prettyPrint: true });
        if (typeof text === 'string') {
          downloadText(text, 'linesOfSight.json');
        }
      },
      name,
    );

  const { action: importAction, destroy: destroyImportAction } =
    createListImportAction(
      async (files) => {
        const newFeatures: Feature[] = [];
        const layerListener = layer
          .getSource()
          .on('addfeature', ({ feature }) => {
            newFeatures.push(feature as Feature);
          });

        const imported = await importIntoLayer(files, app, layer, {
          predicate: isValidLineOfSightObject,
        });
        if (imported) {
          newFeatures.forEach((f) => {
            if (layer.getFeatureById(f.getId()!)) {
              plugin.collectionComponent.collection.add(
                f as LineOfSightFeature,
              );
              if (app.maps.activeMap instanceof CesiumMap) {
                f.set(
                  'intersection',
                  determineIntersection(
                    app.maps.activeMap,
                    layer,
                    f as LineOfSightFeature,
                  ),
                );
              }
            }
          });
        }
        unByKey(layerListener);
        return imported;
      },
      app.windowManager,
      name,
      'category-manager',
    );

  const { action: visibilityAction, destroy: destroyVisibilityAction } =
    createGlobalVisibilityAction(app, layer);

  collectionComponent.addActions([
    exportAction,
    importAction,
    visibilityAction,
  ]);

  const editorCollectionComponent = makeEditorCollectionComponentClass(
    app,
    collectionComponent,
    {
      editor: (item) =>
        createWindowComponentOptions(
          app,
          (
            collectionComponent as EditorCollectionComponentClass<LineOfSightFeature>
          ).getEditorWindowId(item),
          item,
        ),
    },
  );

  const collectionListeners = [
    collection.added.addEventListener((feature) => {
      if (!isValidLineOfSightObject(feature)) {
        getLogger(name).error('Found invalid feature in collection, removing');
        collection.remove(feature);
      } else if (!layer.getFeatureById(feature.getId()!)) {
        layer.addFeatures([feature]);
      }
    }),
    collection.removed.addEventListener((feature) => {
      layer.removeFeaturesById([feature.getId()!]);
    }),
  ];

  return {
    collectionComponent: editorCollectionComponent,
    destroy(): void {
      destroyExportAction();
      destroyImportAction();
      destroyVisibilityAction();
      collectionListeners.forEach((cb) => cb());
    },
  };
}
