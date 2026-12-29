/*
 * Philip Crotwell
 * University of South Carolina, 2019
 * https://www.seis.sc.edu
 */
import { DateTime, Duration, Interval, Zone, FixedOffsetZone } from "luxon";
import { removeTrend } from "./filter.mjs";
import { AMPLITUDE_MODE, FixedHalfWidthAmplitudeScale } from "./scale.mjs";
import {
  Seismogram,
  SeismogramDisplayData,
  findMinMaxOverTimeRange,
} from "./seismogram.mjs";
import { SeismogramSegment } from "./seismogramsegment.mjs";
import { Seismograph } from "./seismograph.mjs";
import { SeismographConfig } from "./seismographconfig.mjs";
import { SeisPlotElement } from "./spelement.mjs";
import {Channel} from "./stationxml.mjs";
import {
  isDef, validStartTime, validEndTime, startDuration, nameForTimeZone,
  anplusb,
  warn
} from "./util.mjs";

export const HELI_CLICK_EVENT = "heliclick";
export const HELI_MOUSE_MOVE_EVENT = "helimousemove";
export const HELICORDER_CSS_ID = "helicordercss";


export const HELICORDER_ELEMENT = "sp-helicorder";

/**
 * Calculates the end time for a helicorder with now being on the last line
 * @return end time
 */
export function getNowLineEndTime(hoursPerLine?: number): DateTime {
  if (! hoursPerLine) { hoursPerLine = 2;}
  const e = DateTime.utc().endOf("hour").plus({ milliseconds: 1 });
  return e.plus({ hours: e.hour % hoursPerLine });
}

export function createNowHelicorderInterval(hours?: number, hoursPerLine?: number): Interval {
  const endTime = getNowLineEndTime(hoursPerLine);
  if (!hours) { hours = 24;}
  return Interval.before(
    endTime,
    Duration.fromObject({ hours: hours }),
  );
}
export interface HeliEventMap extends HTMLElementEventMap {
  "heliclick": CustomEvent<HeliMouseEventType>,
  "helimousemove": CustomEvent<HeliMouseEventType>,
}
export interface IHelicorder extends SeisPlotElement {
  // overload for custom events
  addEventListener<E extends keyof HeliEventMap>(type: E, listener: (ev: HeliEventMap[E]) => any): void;
}
/**
 * A helicorder-like multi-line seismogram display usually covering 24 hours
 *
 * @param inSvgParent the parent element, usually a div tag
 * @param heliConfig configuration object
 * @param seisData the data to display
 */
export class Helicorder extends SeisPlotElement implements IHelicorder {
  constructor(
    seisData?: Array<SeismogramDisplayData>,
    seisConfig?: SeismographConfig,
  ) {
    let heliConfig;
    if (!seisConfig) {
      const timeWindow = createNowHelicorderInterval();
      heliConfig = new HelicorderConfig(timeWindow);
    } else if (seisConfig instanceof HelicorderConfig) {
      heliConfig = seisConfig;
    } else {
      heliConfig = HelicorderConfig.fromSeismographConfig(seisConfig);
    }
    super(seisData, heliConfig);
    if (seisData && seisData.length > 1) {
      throw new Error(
        `Helicorder seisData must be length 1, but was ${seisData.length}`,
      );
    }

    const wrapper = document.createElement("div");
    wrapper.setAttribute("class", "wrapper");
    this.addStyle(helicorder_css, HELICORDER_CSS_ID);
    this.getShadowRoot().appendChild(wrapper);
    // event listener to transform mouse click into time
    this.addEventListener("click", (evt: Event) => {
      const detail = this.calcDetailForEvent(evt);
      const event = new CustomEvent<HeliMouseEventType>(HELI_CLICK_EVENT,
        { detail: detail,
          bubbles: true,
          cancelable: false,
          composed: true
        }
      );
      this.dispatchEvent(event);
    });
    this.addEventListener("mousemove", (evt: Event) => {
      const detail = this.calcDetailForEvent(evt);
      const event = new CustomEvent<HeliMouseEventType>(HELI_MOUSE_MOVE_EVENT,
        { detail: detail,
          bubbles: true,
          cancelable: false,
          composed: true
        }
      );
      this.dispatchEvent(event);
    });
    this.addEventListener(HELI_MOUSE_MOVE_EVENT, (hEvent) => {
      const detail = (hEvent as CustomEvent).detail as HeliMouseEventType;
      wrapper.querySelectorAll(`sp-seismograph`).forEach((seismograph, idx) => {
        if (idx === detail.lineNum) {
          let selectedStyle =
            seismograph.shadowRoot?.querySelector("style.selection");
          if (!selectedStyle) {
            selectedStyle = document.createElement("style");
            seismograph.shadowRoot?.insertBefore(
              selectedStyle,
              seismograph.shadowRoot?.firstChild,
            );
            selectedStyle.setAttribute("class", "selection");
            selectedStyle.textContent = `
              svg g.yLabel text {
                font-weight: bold;
                text-decoration: underline;
              }
            `;
          }
        } else {
          seismograph.shadowRoot?.querySelector("style.selection")?.remove();
        }
      });
    });
  }
  get heliConfig(): HelicorderConfig {
    return this.seismographConfig as HelicorderConfig;
  }
  set heliConfig(config: HelicorderConfig) {
    const seismographList: Array<Seismograph> = this.shadowRoot
      ? Array.from(this.shadowRoot.querySelectorAll("sp-seismograph"))
      : [];
    const oldLinkedAmp =  this.heliConfig.lineSeisConfig.linkedAmplitudeScale;
    if (oldLinkedAmp) {
      seismographList.forEach((e: Seismograph) => {
        oldLinkedAmp.unlink(e.amp_scalable);
      });
    }
    const newLinkedAmp = config.lineSeisConfig.linkedAmplitudeScale;
    if (newLinkedAmp) {
      seismographList.forEach((e: Seismograph) => {
        newLinkedAmp.link(e.amp_scalable);
      });
    }
    this.seismographConfig = config;
  }
  get width(): number {
    const wrapper = this.getShadowRoot().querySelector(
      "div.wrapper",
    ) as HTMLDivElement;
    const rect = wrapper.getBoundingClientRect();
    return rect.width;
  }
  get height(): number {
    const wrapper = this.getShadowRoot().querySelector(
      "div.wrapper",
    ) as HTMLDivElement;
    const rect = wrapper.getBoundingClientRect();
    return rect.height;
  }

  appendSegment(segment: SeismogramSegment) {
    const segMinMax = segment.findMinMax();
    const origMinMax = this.heliConfig.fixedAmplitudeScale;
    const heliTimeRange = this.heliConfig.fixedTimeScale;
    if (!heliTimeRange) {
      throw new Error("Heli is not fixedTimeScale");
    }
    if (validEndTime(heliTimeRange) < validEndTime(segment.timeRange)) {
      const lineDuration = Duration.fromMillis(
        heliTimeRange.toDuration().toMillis() / this.heliConfig.numLines,
      );

      this.heliConfig.fixedTimeScale = Interval.fromDateTimes(
        validStartTime(heliTimeRange).plus(lineDuration),
        validEndTime(heliTimeRange).plus(lineDuration),
      );
      this.redraw();
    }
    if (this.seisData && this.seisData.length > 0) {
      const singleSeisData = this.seisData[0];
      singleSeisData.append(segment);
      if (
        validEndTime(heliTimeRange) < validEndTime(segment.timeRange) ||
        (origMinMax &&
          (segMinMax.min < origMinMax[0] || origMinMax[1] < segMinMax.max)) ||
        this.heliConfig.linkedAmplitudeScale
      ) {
        this.configureAmplitudeFromData(singleSeisData);
        this.redraw(); //redraw because amp changed
      } else {
        // only redraw overlaping graphs

        const seismographList: Array<Seismograph> = this.shadowRoot
          ? Array.from(this.shadowRoot.querySelectorAll("sp-seismograph"))
          : [];
        seismographList.forEach((seisGraph) => {
          const lineInterval =
            seisGraph.displayTimeRangeForSeisDisplayData(singleSeisData);
          if (segment.timeRange.intersection(lineInterval)) {
            // overlaps
            const lineSeisData = this.cutForLine(singleSeisData, lineInterval);

            seisGraph.seisData = [lineSeisData];
          }
        });
      }
    } else {
      // heli is empty
      const sdd = SeismogramDisplayData.fromSeismogram(new Seismogram(segment));
      this.seisData = [sdd];
    }
  }
  /**
   * draws the helicorder.
   */
  draw() {
    this.heliConfig.lineSeisConfig.amplitudeMode =
      this.heliConfig.amplitudeMode;
    this.drawSeismograms();
  }

  /**
   * draws or redraws the seismograms in the helicorder
   *
   * @private
   */
  drawSeismograms(): void {
    if (!this.isConnected) {
      return;
    }
    const wrapper = this.getShadowRoot().querySelector("div") as HTMLDivElement;
    const timeRange = this.heliConfig.fixedTimeScale;
    if (!isDef(timeRange)) {
      throw new Error("Helicorder config must have fixedTimeScale set");
    }

    this.configureAmplitudeFromData();

    let singleSeisData;
    if (this.seisData.length !== 0) {
      singleSeisData = this.seisData[0];
    } else {
      singleSeisData = new SeismogramDisplayData(timeRange);
    }

    const startTime = validStartTime(timeRange);
    const secondsPerLine =
      timeRange.toDuration().toMillis() / 1000 / this.heliConfig.numLines;

    const seismographList: Array<Seismograph> = this.shadowRoot
      ? Array.from(this.shadowRoot.querySelectorAll("sp-seismograph"))
      : [];


    const lineTimes = this.calcTimesForLines(
      startTime,
      secondsPerLine,
      this.heliConfig.numLines,
    );
    const margin = this.heliConfig.margin;
    const nl = this.heliConfig.numLines;
    const maxHeight =
      this.heliConfig.maxHeight !== null
        ? this.heliConfig.maxHeight
        : DEFAULT_MAX_HEIGHT;
    const baseHeight =
      (maxHeight - margin.top - margin.bottom) /
      (nl - (nl - 1) * this.heliConfig.overlap);

    const [timeLabelSpacing, timeLabelOffset] = anplusb(this.heliConfig.timeLabelSpacing);
    for (const lineTime of lineTimes) {
      const lineNumber = lineTime.lineNumber;
      const lineInterval = lineTime.interval;
      const startTime = lineTime.interval.start;
      const endTime = lineTime.interval.end;
      let height = baseHeight;
      const marginTop =
        lineNumber === 0
          ? 0
          : Math.round(-1.0 * height * this.heliConfig.overlap);
      const lineSeisConfig = this.heliConfig.lineSeisConfig.clone();
      // don't title lines past the first
      lineSeisConfig.showTitle = false;

      if (lineNumber === 0) {
        lineSeisConfig.showTitle = true;
        lineSeisConfig.title = this.heliConfig.title;
        lineSeisConfig.isXAxisTop = this.heliConfig.isXAxisTop;
        lineSeisConfig.margin.top += this.heliConfig.margin.top;
        height += this.heliConfig.margin.top;
      } else if (lineNumber === nl - 1) {
        lineSeisConfig.isXAxis = this.heliConfig.isXAxis;
        lineSeisConfig.margin.bottom += this.heliConfig.margin.bottom;
        lineSeisConfig.xLabel = this.heliConfig.xLabel;
        lineSeisConfig.xSublabel = this.heliConfig.xSublabel;
        height += this.heliConfig.margin.bottom;
      }

      lineSeisConfig.xAxisTimeZone = this.heliConfig.xAxisTimeZone;
      lineSeisConfig.fixedTimeScale = lineInterval;
      // Transform current label index into our desired "label grid space" by translating
      // and scaling it. If the result is a whole number within our original range, current
      // line is configured to have a label
      const yLabelStep = (lineNumber - timeLabelOffset) / timeLabelSpacing;
      const doYLabels = Number.isInteger(yLabelStep) && yLabelStep >= 0 && yLabelStep < nl;
      if (doYLabels) {
        lineSeisConfig.yLabel = `${startTime?.setZone(this.heliConfig.yLabelTimeZone).toFormat("HH:mm")}`;
        lineSeisConfig.yLabelRight = `${endTime?.setZone(this.heliConfig.yLabelRightTimeZone).toFormat("HH:mm")}`;
      }
      lineSeisConfig.lineColors = [
        this.heliConfig.lineColors[
          lineNumber % this.heliConfig.lineColors.length
        ],
      ];
      const lineSeisData = this.cutForLine(singleSeisData, lineInterval);

      if (
        this.heliConfig.fixedAmplitudeScale &&
        (this.heliConfig.fixedAmplitudeScale[0] !== 0 ||
          this.heliConfig.fixedAmplitudeScale[1] !== 0)
      ) {
        lineSeisConfig.fixedAmplitudeScale =
          this.heliConfig.fixedAmplitudeScale;
      }

      let seismograph;
      if (seismographList.length > lineNumber) {
        seismograph = seismographList[lineNumber];
        seismograph.setSeisDataAndConfig([lineSeisData], lineSeisConfig);
        if (lineSeisConfig.linkedAmplitudeScale) {
          lineSeisConfig.linkedAmplitudeScale.link(seismograph);
        }
      } else {
        seismograph = new Seismograph([lineSeisData], lineSeisConfig);
        wrapper.appendChild(seismograph);
      }
      seismograph.svg.classed(HELICORDER_SELECTOR, true);
      seismograph.setAttribute("class", "heliLine");
      seismograph.setAttribute(
        "style",
        `height: ${height}px;margin-top: ${marginTop}px`,
      );
      const seismographWrapper = seismograph.shadowRoot?.querySelector(
        "div",
      ) as HTMLDivElement;
      const styleEl = document.createElement("style");
      styleEl.classList.add("helistyle");
      const seismographRoot = seismograph.shadowRoot;
      if (seismographRoot && seismographRoot.querySelector("style.helistyle")==null) {
        const helicss = seismographRoot.insertBefore(
          styleEl,
          seismographWrapper,
        );
        helicss.textContent = `
        .yLabel text {
          font-size: x-small;
          fill: ${lineSeisConfig.lineColors[0]};
        }
        .utclabels {
          position: relative;
          font-size: x-small;
          width: 100%;
        }
        .utclabels div {
          display: flex;
          position: absolute;
          left: 0px;
          justify-content: space-between;
          width: 100%;
          /* Keep labels above opaque card backgrounds without blocking the plot. */
          z-index: 0;
          pointer-events: none;
        }
        `;
      }

      if (lineNumber === 0) {
        let utcDiv = seismographWrapper.querySelector("div.utclabels");
        if (utcDiv != null) {
          seismographWrapper.removeChild(utcDiv);
        }
        utcDiv = document.createElement("div");
        utcDiv.setAttribute("class", "utclabels");
        const innerDiv = utcDiv.appendChild(document.createElement("div"));
        innerDiv.setAttribute("style", `top: ${lineSeisConfig.margin.top}px;`);
        const textEl = innerDiv.appendChild(document.createElement("text"));
        textEl.textContent = nameForTimeZone(this.heliConfig.yLabelTimeZone, startTime);
        // and to top right
        const rightTextEl = innerDiv.appendChild(document.createElement("text"));
        rightTextEl.textContent = nameForTimeZone(this.heliConfig.yLabelRightTimeZone, startTime);
        seismographWrapper.insertBefore(utcDiv, seismographWrapper.firstChild);
      }
      if (this.heliConfig.lineSeisConfig.linkedAmplitudeScale) {
        this.heliConfig.lineSeisConfig.linkedAmplitudeScale.recalculate().catch((e) => warn(e));
      } else {
        seismograph.redraw();
      }
    }
  }

  configureAmplitudeFromData(singleSeisData?: SeismogramDisplayData) {
    const timeRange = this.heliConfig.fixedTimeScale;

    if (!isDef(timeRange)) {
      throw new Error("Helicorder config must have fixedTimeScale set");
    }

    let maxVariation = 1;
    if (singleSeisData == null ) {
      if (this.seisData.length !== 0) {
        singleSeisData = this.seisData[0];
      } else {
        singleSeisData = new SeismogramDisplayData(timeRange);
      }
    }
    if (singleSeisData.seismogram) {
      const mul_percent = 1.01;
      if (
        !this.heliConfig.fixedAmplitudeScale ||
        (this.heliConfig.fixedAmplitudeScale[0] === 0 &&
          this.heliConfig.fixedAmplitudeScale[1] === 0)
      ) {
        if (this.heliConfig.maxVariation === 0) {
          if (singleSeisData.seismogram.timeRange.overlaps(timeRange)) {
            const minMax = findMinMaxOverTimeRange(
              [singleSeisData],
              timeRange,
              false,
              this.heliConfig.amplitudeMode,
            );
            maxVariation = minMax.expandPercentage(mul_percent).fullWidth;
          }
        } else {
          maxVariation = this.heliConfig.maxVariation;
        }
        if (this.heliConfig.lineSeisConfig.linkedAmplitudeScale) {
          this.heliConfig.lineSeisConfig.linkedAmplitudeScale.halfWidth =
            maxVariation;
        }
      }
    }
  }

  cutForLine(
    singleSeisData: SeismogramDisplayData,
    lineInterval: Interval,
  ): SeismogramDisplayData {
    let lineCutSeis;
    let lineSeisData;

    if (singleSeisData.seismogram) {
      lineCutSeis = singleSeisData.seismogram.cut(lineInterval);
      if (lineCutSeis && this.heliConfig.detrendLines) {
        lineCutSeis = removeTrend(lineCutSeis);
      }
      lineSeisData = singleSeisData.cloneWithNewSeismogram(lineCutSeis);
    } else {
      // no data in window, but keep seisData in case of markers, etc
      lineSeisData = singleSeisData.clone();
    }

    lineSeisData.timeRange = lineInterval;
    return lineSeisData;
  }
  /**
   * Calculates the time range covered by each line of the display
   *
   * @param   startTime      start of display
   * @param   secondsPerLine seconds covered by each line
   * @param   numberOfLines  number of lines
   * @returns Array of HeliTimeRange, one per line
   */
  calcTimesForLines(
    startTime: DateTime,
    secondsPerLine: number,
    numberOfLines: number,
  ): Array<HeliTimeRange> {
    const out = [];
    let s = startTime;
    const durationPerLine = Duration.fromMillis(secondsPerLine * 1000);
    for (let lineNum = 0; lineNum < numberOfLines; lineNum++) {
      const startEnd = new HeliTimeRange(s, durationPerLine, lineNum);
      out.push(startEnd);
      s = validEndTime(startEnd.interval);
    }

    return out;
  }
  calcDetailForEvent(evt: Event): HeliMouseEventType {
    if (! (evt instanceof MouseEvent)) {
      throw new Error("expect mouse event but not instanceof");
    }
    const heliMargin = this.heliConfig.margin;
    const margin = this.heliConfig.lineSeisConfig.margin;
    const nl = this.heliConfig.numLines;
    const maxHeight =
      this.heliConfig.maxHeight !== null
        ? this.heliConfig.maxHeight
        : DEFAULT_MAX_HEIGHT;
    const baseHeight =
      (maxHeight - (heliMargin.top + heliMargin.bottom)) /
      (nl - (nl - 1) * this.heliConfig.overlap);

    let clickLine;
    if (evt.offsetY < heliMargin.top + baseHeight * 0.5) {
      clickLine = 0;
    } else {
      clickLine = Math.round(
        (evt.offsetY - heliMargin.top - baseHeight * 0.5) /
          (baseHeight * (1 - this.heliConfig.overlap)),
      );
    }
    const timeRange = this.heliConfig.fixedTimeScale;
    if (timeRange) {
      const timeLineFraction =
        (evt.offsetX - margin.left) / (this.width - margin.left - margin.right);

      const secondsPerLine =
        timeRange.toDuration().toMillis() / 1000 / this.heliConfig.numLines;
      const clickTime = validStartTime(timeRange).plus(
        Duration.fromMillis(
          (clickLine + timeLineFraction) * secondsPerLine * 1000,
        ),
      );
      let channel = null;
      if (this.seisData.length > 0) {channel = this.seisData[0].channel;}
      return {
        mouseevent: evt,
        time: clickTime,
        lineNum: clickLine,
        channel: channel
      };
    } else {
      throw new Error("Helicorder must be fixedTimeScale");
    }
  }
}
export const DEFAULT_MAX_HEIGHT = 600;

/**
 * Configuration of the helicorder
 *
 * Note that setting maxVariation=0 and fixedAmplitudeScale=[0,0] will scale the
 * data to max
 *
 * @param timeRange the time range covered by the helicorder, required
 * @param lineSeisConfig seismograph config for the individual seismograph lines
 */
export class HelicorderConfig extends SeismographConfig {
  lineSeisConfig: SeismographConfig;
  overlap: number;
  numLines: number;
  maxVariation: number;
  detrendLines = false;
  yLabelTimeZone: string|Zone<boolean> = FixedOffsetZone.utcInstance;
  yLabelRightTimeZone: string|Zone<boolean> = FixedOffsetZone.utcInstance;
  timeLabelSpacing: string|number;

  constructor(timeRange: Interval, lineSeisConfig?: SeismographConfig) {
    super();

    if (!isDef(timeRange)) {
      throw new Error("Helicorder config must have fixedTimeScale set");
    }

    this.fixedTimeScale = timeRange;
    this.maxVariation = 0;
    this.maxHeight = DEFAULT_MAX_HEIGHT;
    this.xLabel = "";
    this.yLabel = "";
    this.xSublabel = "";
    this.ySublabel = " ";
    this.ySublabelIsUnits = false;
    this.isXAxis = true;
    this.isXAxisTop = true;
    this.isYAxis = false;
    this.overlap = 0.5;
    this.numLines = 12;
    this.margin.left = 0;
    this.margin.right = 0;
    this.margin.top = 40;
    this.timeLabelSpacing = 1;
    this.lineColors = ["skyblue", "olivedrab", "goldenrod"];
    if (lineSeisConfig == null) {
      lineSeisConfig = new SeismographConfig();
      lineSeisConfig.amplitudeMode = AMPLITUDE_MODE.MinMax;
      lineSeisConfig.linkedAmplitudeScale = new FixedHalfWidthAmplitudeScale(
        1,
      );

      lineSeisConfig.ySublabel = ` `;
      lineSeisConfig.xLabel = " ";
      lineSeisConfig.yLabel = ""; // replace later with `${startTime.toFormat("HH:mm")}`;

      lineSeisConfig.yLabelOrientation = "horizontal";
      lineSeisConfig.ySublabelIsUnits = false;
      lineSeisConfig.isXAxis = false;
      lineSeisConfig.isYAxis = false;
      lineSeisConfig.minHeight = 80;
      lineSeisConfig.margin.top = 0;
      lineSeisConfig.margin.bottom = 0;
      lineSeisConfig.margin.left = 37;
      lineSeisConfig.margin.right = 37;
      lineSeisConfig.wheelZoom = false;
    }
    this.lineSeisConfig = lineSeisConfig;
  }
  static fromSeismographConfig(seisConfig: SeismographConfig): HelicorderConfig {
    if (!seisConfig.fixedTimeScale) {
      throw new Error("Helicorder config must have fixedTimeScale set");
    }
    const heliConfig = new HelicorderConfig(seisConfig.fixedTimeScale, seisConfig);
    heliConfig.lineColors = seisConfig.lineColors;
    return heliConfig;
  }
}

/**
 * Time range for a single line of the helicorder, extends Interval
 * to add the line number
 */
export class HeliTimeRange {
  lineNumber: number;
  interval: Interval;

  constructor(startTime: DateTime, duration: Duration, lineNumber: number) {
    this.interval = startDuration(startTime, duration);
    this.lineNumber = lineNumber;
  }
}

/** default styling for helicorder plots. */
export const helicorder_css = `
:host {
  display: block;
  min-height: 200px;
  height: 100%;
  cursor: crosshair;
}
`;

export const HELICORDER_SELECTOR = "helicorder";
export const HELI_COLOR_CSS_ID = "helicordercolors";
export type HeliMouseEventType = {
  mouseevent: MouseEvent;
  time: DateTime;
  lineNum: number;
  channel?: Channel|null;
};
customElements.define(HELICORDER_ELEMENT, Helicorder);
