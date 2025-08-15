import { reactive, watch } from 'vue';
import { CesiumMap } from '@vcmap/core';
import type {
  EditorCollectionComponentClass,
  SingleToolboxComponentOptions,
  VcsUiApp,
  WindowComponentOptions,
} from '@vcmap/ui';
import { ToolboxType, WindowSlot } from '@vcmap/ui';
import type { LineOfSightPlugin } from './index.js';
import type { LineOfSightFeature } from './setup.js';
import { defaultViewpointValues } from './setup.js';
import LineOfSightWindow from './LineOfSightWindow.vue';
import { name } from '../package.json';

const ICON = '$vcsViewshed360';
const INFO_URL = 'tools/lineofsightTool.html';

export function createWindowComponentOptions(
  app: VcsUiApp,
  windowId: string,
  feature?: LineOfSightFeature,
): WindowComponentOptions {
  return {
    id: windowId,
    component: LineOfSightWindow,
    props: {
      featureId: feature?.getId(),
    },
    parentId: 'category-manager',
    slot: WindowSlot.DYNAMIC_LEFT,
    state: {
      headerTitle: (feature?.get('title') as string) ?? 'lineOfSight.create',
      headerIcon: ICON,
      infoUrlCallback: app.getHelpUrlCallback(INFO_URL),
    },
  };
}

export function ensureWindowIsOpen(
  app: VcsUiApp,
  collectionComponent: EditorCollectionComponentClass<LineOfSightFeature>,
  feature?: LineOfSightFeature,
): void {
  const windowId = collectionComponent.getEditorWindowId(feature!);
  if (!app.windowManager.has(windowId)) {
    app.windowManager.add(
      createWindowComponentOptions(app, windowId, feature),
      name,
    );
    if (feature && collectionComponent.collection.has(feature)) {
      collectionComponent.selection.value = [
        collectionComponent.getListItemForItem(feature)!,
      ];
    }
  }
}

function createToolbox(
  app: VcsUiApp,
  plugin: LineOfSightPlugin,
): { toolbox: SingleToolboxComponentOptions; destroy: () => void } {
  const { activeLineOfSightFeature, collectionComponent, editorSession } =
    plugin;
  const windowId = collectionComponent.getEditorWindowId(
    activeLineOfSightFeature.value!,
  );
  const toolbox: SingleToolboxComponentOptions = {
    type: ToolboxType.SINGLE,
    action: reactive({
      name,
      title: 'lineOfSight.lineOfSight',
      icon: ICON,
      active: !!activeLineOfSightFeature.value,
      background: !app.windowManager.has(windowId),
      disabled: !(app.maps.activeMap instanceof CesiumMap),
      async callback(): Promise<void> {
        if (!this.active) {
          await plugin.startCreateLineOfSightSession(
            defaultViewpointValues.altitudeMode,
          );
        } else if (this.background && activeLineOfSightFeature.value) {
          ensureWindowIsOpen(
            app,
            collectionComponent,
            activeLineOfSightFeature.value,
          );
        } else {
          activeLineOfSightFeature.value = undefined;
          editorSession.value?.stop();
          collectionComponent.selection.value = [];
          app.windowManager.remove(windowId);
        }
      },
    }),
  };

  const pluginStateWatcher = watch(
    [plugin.editorSession, plugin.activeLineOfSightFeature],
    () => {
      toolbox.action.active = !!(
        plugin.activeLineOfSightFeature.value || plugin.editorSession.value
      );
    },
  );

  const listeners = [
    app.maps.mapActivated.addEventListener((map) => {
      toolbox.action.disabled = !(map instanceof CesiumMap);
    }),
    app.windowManager.added.addEventListener(({ id }) => {
      if (id === windowId) {
        toolbox.action.background = false;
      }
    }),
    app.windowManager.removed.addEventListener(({ id }) => {
      if (id === windowId) {
        toolbox.action.background = true;
      }
    }),
  ];

  return {
    destroy(): void {
      pluginStateWatcher();
      listeners.forEach((cb) => {
        cb();
      });
    },
    toolbox,
  };
}

export function addToolButtons(
  app: VcsUiApp,
  plugin: LineOfSightPlugin,
): () => void {
  const { toolbox, destroy: destroyToolbox } = createToolbox(app, plugin);
  const createId = app.toolboxManager.add(toolbox, name).id;

  return () => {
    app.toolboxManager.remove(createId);
    destroyToolbox();
  };
}
