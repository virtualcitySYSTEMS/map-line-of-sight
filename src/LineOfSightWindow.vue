<template>
  <v-sheet>
    <template v-if="sessionType === SessionType.CREATE">
      <VcsHelp>
        <v-row no-gutters>
          <v-col cols="2" class="pr-1 d-flex justify-center">
            <svg
              width="46"
              height="42"
              viewBox="0 0 46 42"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M22 23.25c0 .189-.091.47-.473.83-.384.363-.992.736-1.827 1.07-1.665.666-4.033 1.1-6.7 1.1s-5.035-.434-6.7-1.1c-.835-.334-1.443-.707-1.827-1.07-.381-.36-.473-.641-.473-.83s.091-.47.473-.83c.384-.363.992-.736 1.827-1.07 1.665-.666 4.033-1.1 6.7-1.1s5.035.434 6.7 1.1c.835.334 1.444.707 1.827 1.07.381.36.473.641.473.83Z"
                fill="#409D76"
                fill-opacity=".212"
                stroke="#409D76"
                stroke-width="2"
              />
              <path
                d="m7.252 23.783-.1-.079a2.06 2.06 0 0 1-.248-2.901 10.4 10.4 0 0 0 1.95-3.946 16.2 16.2 0 0 0 .417-3.625v-.063a2.26 2.26 0 0 0-.4 1.295c-.09 1.18-1.024 2.043-2.138 2.043l-.049-.004h-.097c-1.222-.066-2.12-1.07-2.055-2.244.063-2.42 1.54-4.653 3.764-5.664a6.38 6.38 0 0 1 6.392.555l.965.69c.386.278.816.493 1.268.636l1.048.33c.939.218 1.62 1.127 1.564 2.144a2.08 2.08 0 0 1-.695 1.449c-.416.373-.96.561-1.513.535-.228-.024-.416-.036-.638-.106l-1.113-.354a8.8 8.8 0 0 1-1.963-.896v.652c0 .029.016.069.049.092a16.2 16.2 0 0 1 4.577 7.152c.34 1.176-.301 2.337-1.407 2.657a2.2 2.2 0 0 1-.652.099h-.04a2.16 2.16 0 0 1-2.016-1.418 14 14 0 0 0-1.609-3.43 16 16 0 0 1-2.21 4.042 2.27 2.27 0 0 1-1.726.806c-.465 0-.93-.147-1.325-.447M11.508 7.27c-1.685.045-3.04-1.306-3.08-2.995.043-1.712 1.438-3.05 3.113-3.023 1.722-.043 3.078 1.309 3.12 2.987l-.02.33c-.178 1.557-1.48 2.703-2.994 2.703z"
                fill="#333"
              />
              <path
                stroke="#409D76"
                stroke-width="2"
                d="m17.907 24.9 25.107 14.992"
              />
              <path
                d="m34.5 39.15 9.323 1.195-2.41-5.095"
                stroke="#409D76"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </v-col>
          <v-col class="pl-1">
            <p>{{ $t('lineOfSight.createHelp') }}</p>
          </v-col>
        </v-row>
      </VcsHelp>
      <v-row no-gutters class="px-1">
        <v-col>
          <VcsCheckbox
            v-model="altitudeModeOnCreation"
            true-value="offset"
            false-value="absolute"
            label="lineOfSight.hasOffset"
          />
        </v-col>
        <v-col cols="3">
          <VcsTextField
            v-model.number="offsetOnCreation"
            type="number"
            unit="m"
            placeholder="0"
          />
        </v-col>
      </v-row>
      <v-divider />
      <div class="d-flex w-full justify-end px-2 pt-2 pb-1">
        <VcsFormButton tooltip="lineOfSight.cancel" @click="cancel()">
          {{ $t('lineOfSight.cancel') }}</VcsFormButton
        >
      </div>
    </template>
    <template v-else>
      <VcsFormSection
        heading="lineOfSight.viewpoint"
        :header-actions="headerActions"
      >
        <v-container class="py-0 px-1">
          <v-row no-gutters>
            <span class="px-1 py-0">{{ $t('lineOfSight.position') }}</span>
          </v-row>
          <v-row no-gutters>
            <v-col>
              <VcsCoordinate
                :model-value="viewpointPosition"
                @update:model-value="updateViewpointPosition"
              />
            </v-col>
          </v-row>
          <v-row no-gutters>
            <v-col>
              <VcsCheckbox
                :model-value="viewpointAltitudeMode"
                true-value="offset"
                false-value="absolute"
                label="lineOfSight.hasOffset"
                @update:model-value="updateViewpointAltitudeMode"
              />
            </v-col>
            <v-col cols="3">
              <VcsTextField
                :model-value="viewpointOffset"
                type="number"
                unit="m"
                placeholder="0"
                @update:model-value="updateViewpointOffset"
              />
            </v-col>
          </v-row>
        </v-container>
      </VcsFormSection>
      <VcsFormSection heading="lineOfSight.target">
        <v-row no-gutters>
          <span class="px-2 py-0">{{ $t('lineOfSight.position') }}</span>
        </v-row>
        <v-row no-gutters class="px-1">
          <VcsCoordinate
            :model-value="targetPosition"
            @update:model-value="updateTargetPosition"
          />
        </v-row>
      </VcsFormSection>
      <v-divider />
      <div class="d-flex w-full justify-space-between px-2 pt-2 pb-1">
        <VcsFormButton
          tooltip="lineOfSight.addToMyWorkspace"
          icon="$vcsComponentsPlus"
          :disabled="isPersisted"
          class="mr-auto"
          @click="addToMyWorkspace()"
        />
        <VcsFormButton
          tooltip="lineOfSight.refresh"
          variant="filled"
          icon="mdi-refresh"
          class="mr-2"
          @click="refresh()"
        />
        <VcsFormButton
          variant="filled"
          tooltip="lineOfSight.create"
          @click="createNewLineOfSight()"
        >
          {{ $t('lineOfSight.new') }}
        </VcsFormButton>
      </div>
    </template>
  </v-sheet>
</template>

<script lang="ts">
  import type { VcsUiApp, WindowState } from '@vcmap/ui';
  import {
    VcsCheckbox,
    VcsCoordinate,
    VcsFormButton,
    VcsFormSection,
    VcsHelp,
    VcsTextField,
  } from '@vcmap/ui';
  import type { PropType, Ref } from 'vue';
  import {
    computed,
    defineComponent,
    inject,
    onUnmounted,
    ref,
    watch,
  } from 'vue';
  import { VCol, VContainer, VDivider, VRow, VSheet } from 'vuetify/components';
  import { CesiumMap, Projection, SessionType } from '@vcmap/core';
  import type { Coordinate } from 'ol/coordinate.js';
  import { unByKey } from 'ol/Observable.js';
  import type { EventsKey } from 'ol/events.js';
  import type { LineOfSightPlugin } from './index.js';
  import type { LineOfSightFeature, ViewpointAltitudeMode } from './setup.js';
  import { defaultViewpointValues, determineIntersection } from './setup.js';
  import { name } from '../package.json';
  import createJumpToViewpointAction from './jumpToViewpointAction.js';

  /**
   * Reads the coordinates from LinePoints and returns it as wgs84
   */
  function getPositionForLinePointsIndex(
    lineOfSight: LineOfSightFeature | undefined,
    index: 0 | 1,
  ): Coordinate | undefined {
    const coordinates = lineOfSight?.getGeometry()?.getCoordinates()[index];
    return coordinates ? Projection.mercatorToWgs84(coordinates) : coordinates;
  }

  /**
   * Reads the coordinates from viewpoint and returns it as wgs84
   */
  function getViewpointPosition(
    lineOfSight: LineOfSightFeature | undefined,
    altitudeMode: ViewpointAltitudeMode | undefined,
  ): Coordinate | undefined {
    const absolutePosition = getPositionForLinePointsIndex(lineOfSight, 0);
    const offset = lineOfSight?.get('viewpoint_offset');
    if (absolutePosition && altitudeMode === 'offset' && offset) {
      absolutePosition[2] -= offset;
    }
    return absolutePosition;
  }

  /**
   * Reads the coordinates from target and returns it as wgs84
   */
  function getTargetPosition(
    lineOfSight: LineOfSightFeature | undefined,
  ): Coordinate | undefined {
    return getPositionForLinePointsIndex(lineOfSight, 1);
  }

  function createTitle(collectionFeatures: LineOfSightFeature[]): string {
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

  export default defineComponent({
    name: 'LineOfSightWindow',
    components: {
      VSheet,
      VDivider,
      VContainer,
      VRow,
      VCol,
      VcsHelp,
      VcsFormSection,
      VcsCoordinate,
      VcsFormButton,
      VcsCheckbox,
      VcsTextField,
    },
    props: {
      featureId: {
        type: String,
        default: undefined,
        required: false,
      },
      windowState: {
        type: Object as PropType<WindowState>,
        default: () => ({}),
      },
    },
    setup(props) {
      const app = inject('vcsApp') as VcsUiApp;
      const plugin = app.plugins.getByKey(name) as LineOfSightPlugin;
      const {
        activeLineOfSightFeature,
        collectionComponent,
        editorSession,
        lineOfSightLayer,
      } = plugin;

      const { windowState } = props;

      const isPersisted = ref(false);
      const altitudeModeOnCreation = ref(
        editorSession.value?.altitudeMode ??
          defaultViewpointValues.altitudeMode,
      );
      const offsetOnCreation = ref(
        editorSession.value?.offset ?? defaultViewpointValues.offset,
      );
      const viewpointPosition: Ref<Coordinate | undefined> = ref();
      const viewpointOffset: Ref<number | undefined> = ref();
      const targetPosition: Ref<Coordinate | undefined> = ref();
      const viewpointAltitudeMode: Ref<ViewpointAltitudeMode | undefined> =
        ref();

      const {
        action: jumpToViewpointAction,
        destroy: destroyJumpToViewpointAction,
        removeCachedView,
      } = createJumpToViewpointAction(app, activeLineOfSightFeature);

      let listenerKeys: EventsKey[] = [];
      watch(
        activeLineOfSightFeature,
        (current) => {
          removeCachedView();
          listenerKeys.forEach((key) => {
            unByKey(key);
          });
          listenerKeys = [];
          if (current) {
            listenerKeys = [
              current.on('propertychange', ({ key }) => {
                if (key === 'viewpoint_altitudeMode') {
                  viewpointAltitudeMode.value = current.get(key);
                } else if (key === 'title') {
                  windowState.headerTitle = current.get(key);
                } else if (key === 'viewpoint_offset') {
                  viewpointOffset.value = current.get(key);
                }
              }),
              current.getGeometry()!.on('change', () => {
                const { activeMap } = app.maps;
                if (activeMap instanceof CesiumMap)
                  current.set(
                    'intersection',
                    determineIntersection(activeMap, lineOfSightLayer, current),
                  );
              }),
            ];
            viewpointAltitudeMode.value = current.getProperty(
              'viewpoint_altitudeMode',
            );
            viewpointOffset.value = current.get('viewpoint_offset');
            viewpointPosition.value = getViewpointPosition(
              current,
              viewpointAltitudeMode.value,
            );
            targetPosition.value = getTargetPosition(current);
            isPersisted.value = collectionComponent.collection.has(current);
          }
        },
        { immediate: true },
      );

      watch(
        () => props.featureId,
        () => {
          if (
            props.featureId &&
            activeLineOfSightFeature?.value?.getId() !== props.featureId
          ) {
            const feature = lineOfSightLayer.getFeatureById(props.featureId);
            if (feature) {
              activeLineOfSightFeature.value = feature as LineOfSightFeature;
            }
          }
        },
        { immediate: true },
      );

      watch(altitudeModeOnCreation, () => {
        if (editorSession.value?.type === SessionType.CREATE) {
          editorSession.value.altitudeMode = altitudeModeOnCreation.value;
        }
      });
      watch(offsetOnCreation, (offset) => {
        if (editorSession.value?.type === SessionType.CREATE) {
          editorSession.value.offset = offset;
        }
      });
      watch(viewpointAltitudeMode, (newMode) => {
        if (newMode) {
          activeLineOfSightFeature.value?.set(
            'viewpoint_altitudeMode',
            newMode,
          );
          viewpointPosition.value = getViewpointPosition(
            activeLineOfSightFeature.value,
            newMode,
          );
        }
      });

      onUnmounted(() => {
        listenerKeys.forEach((key) => {
          unByKey(key);
        });
        destroyJumpToViewpointAction();
        editorSession.value?.stop();
      });

      return {
        sessionType: computed(() => editorSession.value?.type),
        SessionType,
        altitudeModeOnCreation,
        offsetOnCreation,
        viewpointAltitudeMode,
        viewpointOffset,
        viewpointPosition,
        targetPosition,
        headerActions: [jumpToViewpointAction],
        updateViewpointAltitudeMode(value: ViewpointAltitudeMode): void {
          removeCachedView();
          activeLineOfSightFeature.value?.set('viewpoint_altitudeMode', value);
        },
        /** @param value Coordinate as WGS84 */
        updateViewpointPosition(value: Coordinate): void {
          removeCachedView();
          const newCoords = Projection.wgs84ToMercator(value);
          const geometry = activeLineOfSightFeature.value?.getGeometry();
          const currentLineCoords = geometry?.getCoordinates();
          if (geometry && currentLineCoords) {
            if (
              viewpointAltitudeMode.value === 'offset' &&
              viewpointOffset.value
            ) {
              newCoords[2] += viewpointOffset.value;
            }
            geometry.setCoordinates([newCoords, currentLineCoords[1]]);
          }
        },
        updateViewpointOffset(value: number | undefined): void {
          activeLineOfSightFeature.value?.set(
            'viewpoint_offset',
            Number(value),
          );
        },
        /** @param value Coordinate as WGS84 */
        updateTargetPosition(value: Coordinate): void {
          removeCachedView();
          const mercatorCoord = Projection.wgs84ToMercator(value);
          const geometry = activeLineOfSightFeature.value?.getGeometry();
          const coordinates = geometry?.getCoordinates();
          if (geometry && coordinates) {
            coordinates[1] = mercatorCoord;
            geometry.setCoordinates(coordinates);
          }
        },
        async createNewLineOfSight(): Promise<void> {
          await plugin.startCreateLineOfSightSession(
            viewpointAltitudeMode.value,
            viewpointOffset.value,
          );
        },
        isPersisted,
        addToMyWorkspace(): void {
          const feature = activeLineOfSightFeature.value;
          if (feature) {
            feature.set(
              'title',
              createTitle([...collectionComponent.collection]),
            );
            collectionComponent.collection.add(feature);
            collectionComponent.selection.value = [
              collectionComponent.getListItemForItem(feature)!,
            ];
            isPersisted.value = true;
          }
        },
        cancel(): void {
          editorSession.value?.stop();
        },
        refresh(): void {
          const { activeMap } = app.maps;
          const feature = activeLineOfSightFeature.value;
          if (feature && activeMap instanceof CesiumMap) {
            feature.set(
              'intersection',
              determineIntersection(activeMap, lineOfSightLayer, feature),
            );
          }
        },
      };
    },
  });
</script>
