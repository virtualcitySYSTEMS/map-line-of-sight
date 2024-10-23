import type { CesiumMap, ViewpointOptions } from '@vcmap/core';
import {
  initialBearingBetweenCoords,
  mercatorToCartesian,
  Projection,
  Viewpoint,
} from '@vcmap/core';
import type { VcsAction, VcsUiApp } from '@vcmap/ui';
import type { ShallowRef } from 'vue';
import { reactive } from 'vue';
import type { Coordinate } from 'ol/coordinate';
import { Cartesian3, Math as CesiumMath } from '@vcmap-cesium/engine';
import type { LineOfSightFeature } from './setup';

type JumpToViewpointState = 'jumpTo' | 'returnTo' | 'loading';

function getTitle(state: JumpToViewpointState): string {
  return state === 'returnTo'
    ? 'lineOfSight.returnToViewpoint'
    : 'lineOfSight.jumpToViewpoint';
}

function updateAction(
  action: VcsAction,
  state: JumpToViewpointState,
  movementDisabled: boolean,
): void {
  action.active = state === 'returnTo';
  action.title = getTitle(state);
  action.icon = state === 'loading' ? '$vcsProgress' : 'mdi-human-male';
  action.disabled = state === 'loading' || movementDisabled;
}

/**
 * Calculates Viewpoint options from two points in mercator coordinates
 */
function calcViewpointOptions(
  viewpoint: Coordinate,
  target: Coordinate,
): ViewpointOptions {
  const thirdPoint =
    viewpoint[2] > target[2]
      ? [viewpoint[0], viewpoint[1], target[2]]
      : [target[0], target[1], viewpoint[2]];

  const cartesianViewpoint = mercatorToCartesian(viewpoint);
  const cartesianTarget = mercatorToCartesian(target);
  const cartesianThirdPoint = mercatorToCartesian(thirdPoint);

  const direction = Cartesian3.subtract(
    cartesianTarget,
    cartesianViewpoint,
    new Cartesian3(),
  );
  const directionThirdPoint = Cartesian3.subtract(
    cartesianThirdPoint,
    cartesianViewpoint,
    new Cartesian3(),
  );

  Cartesian3.normalize(direction, direction);
  Cartesian3.normalize(directionThirdPoint, directionThirdPoint);

  let pitch = CesiumMath.toDegrees(
    Math.acos(Cartesian3.dot(direction, directionThirdPoint)),
  );
  if (viewpoint[2] > target[2]) {
    pitch -= 90;
  }

  const wgs84Viewpoint = Projection.mercatorToWgs84(viewpoint);
  const wgs84Target = Projection.mercatorToWgs84(target);

  return {
    cameraPosition: wgs84Viewpoint,
    heading: initialBearingBetweenCoords(wgs84Viewpoint, wgs84Target),
    roll: 0,
    distance: 0,
    pitch,
    animate: true,
  };
}

export default function createJumpToViewpointAction(
  app: VcsUiApp,
  lineOfSight: ShallowRef<LineOfSightFeature | undefined>,
): { action: VcsAction; destroy: () => void; removeCachedView: () => void } {
  /** Cached view point when jumping to viewpoint of line of sight. This allows to jump back to prev position when clicking 'jump to viewpoint' again, without changing position. */
  let cachedViewpoint: Viewpoint | undefined;
  let removeCachedView = (): void => {};

  const action = reactive({
    name: 'lineOfSight-jumpToViewpoint',
    title: getTitle('jumpTo'),
    icon: 'mdi-human-male',
    active: false,
    disabled: app.maps.activeMap?.movementApiCallsDisabled ?? false,
    async callback(): Promise<void> {
      const { activeMap } = app.maps;
      const lineCoordinates = lineOfSight.value
        ?.getGeometry()
        ?.getCoordinates();

      if (lineCoordinates && !cachedViewpoint && activeMap) {
        cachedViewpoint =
          (await app.maps.activeMap?.getViewpoint()) || undefined;

        const camera = (activeMap as CesiumMap).getScene()?.camera;
        let listener: (() => void) | undefined;
        removeCachedView = (): void => {
          listener?.();
          cachedViewpoint = undefined;
          updateAction(action, 'jumpTo', activeMap.movementApiCallsDisabled);
          removeCachedView = (): void => {};
        };

        const viewpointOptions = calcViewpointOptions(
          lineCoordinates[0],
          lineCoordinates[1],
        );

        updateAction(action, 'loading', activeMap.movementApiCallsDisabled);
        await app.maps.activeMap?.gotoViewpoint(
          new Viewpoint(viewpointOptions),
        );
        updateAction(action, 'returnTo', activeMap.movementApiCallsDisabled);

        listener = camera?.changed.addEventListener(() => {
          removeCachedView();
        });
      } else if (cachedViewpoint) {
        await activeMap?.gotoViewpoint(cachedViewpoint);
        removeCachedView();
      }
    },
  });

  const movementDisabledListener =
    app.maps.activeMap?.movementDisabledChanged.addEventListener((options) => {
      action.disabled = options.apiCalls;
    });
  return {
    action,
    destroy(): void {
      removeCachedView();
      movementDisabledListener?.();
    },
    removeCachedView(): void {
      removeCachedView();
    },
  };
}
