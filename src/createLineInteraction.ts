import type { InteractionEvent } from '@vcmap/core';
import { AbstractInteraction, EventType, VcsEvent } from '@vcmap/core';
import Feature from 'ol/Feature';
import { LineString } from 'ol/geom.js';
import type { Coordinate } from 'ol/coordinate.js';
import { defaultViewpointValues, type ViewpointAltitudeMode } from './setup.js';

export function createLineOfSightFeature(
  coordinates: Coordinate[],
  altitudeMode: ViewpointAltitudeMode,
  offset: number,
): Feature<LineString> {
  return new Feature({
    title: 'lineOfSight.temporary',
    geometry: new LineString(coordinates),
    olcs_altitudeMode: 'absolute',
    // eslint-disable-next-line @typescript-eslint/naming-convention
    viewpoint_altitudeMode: altitudeMode,
    // eslint-disable-next-line @typescript-eslint/naming-convention
    viewpoint_offset: offset,
  });
}

export default class CreateLineInteraction extends AbstractInteraction {
  private _viewpointSet = new VcsEvent<Feature<LineString>>();

  private _line: Feature<LineString> | undefined;

  private _finished = new VcsEvent<Feature<LineString>>();

  public viewpointAltitudeMode: ViewpointAltitudeMode;

  private _viewpointOffset: number;

  constructor(altitudeMode?: ViewpointAltitudeMode, offset?: number) {
    super(EventType.CLICK);

    this.viewpointAltitudeMode =
      altitudeMode ?? defaultViewpointValues.altitudeMode;

    this._viewpointOffset = offset ?? defaultViewpointValues.offset;

    this.setActive();
  }

  get finished(): VcsEvent<Feature<LineString>> {
    return this._finished;
  }

  get viewpointSet(): VcsEvent<Feature<LineString>> {
    return this._viewpointSet;
  }

  set offset(value: number) {
    if (this._line) {
      this._line.set('viewpoint_offset', value);
    }
    this._viewpointOffset = value;
  }

  get offset(): number {
    return this._viewpointOffset;
  }

  pipe(event: InteractionEvent): Promise<InteractionEvent> {
    if (event.position && !event.position.every((c) => c === 0)) {
      if (!this._line) {
        const position = [...event.position];
        if (this.viewpointAltitudeMode === 'offset') {
          position[2] += this._viewpointOffset;
        }
        this._line = createLineOfSightFeature(
          [position],
          this.viewpointAltitudeMode,
          this._viewpointOffset,
        );
        this._viewpointSet.raiseEvent(this._line);
      } else {
        const geometry = this._line.getGeometry()!;
        geometry.setCoordinates(
          geometry.getCoordinates().concat([event.position]),
        );
        this.setActive(false);
        this._finished.raiseEvent(this._line);
      }
    }
    return Promise.resolve(event);
  }

  destroy(): void {
    this._finished.destroy();
    this._viewpointSet.destroy();
    super.destroy();
  }
}
