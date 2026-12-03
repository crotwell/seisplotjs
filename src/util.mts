/*
 * Philip Crotwell
 * University of South Carolina, 2019
 * https://www.seis.sc.edu
 */
import { version } from "./version.mjs";
import { DateTime, Duration, Interval, Zone, FixedOffsetZone } from "luxon";
export const XML_MIME = "application/xml";
export const JSON_MIME = "application/json";
export const JSONAPI_MIME = "application/vnd.api+json";
export const SVG_MIME = "image/svg+xml";
export const TEXT_MIME = "text/plain";
export const BINARY_MIME = "application/octet-stream";

export const UTC_OPTIONS = { zone: FixedOffsetZone.utcInstance };

export function hasArgs(value: unknown): boolean {
  return arguments.length !== 0 && typeof value !== "undefined";
}
export function hasNoArgs(value: unknown): boolean {
  return arguments.length === 0 || typeof value === "undefined";
}
export function isStringArg(value: unknown): value is string {
  return (
    arguments.length !== 0 &&
    (typeof value === "string" || (isObject(value) && value instanceof String))
  );
}
export function isNumArg(value: unknown): value is number {
  return (
    arguments.length !== 0 &&
    (typeof value === "number" || (isObject(value) && value instanceof Number))
  );
}
export function isNonEmptyStringArg(value: unknown): value is string {
  return arguments.length !== 0 && isStringArg(value) && value.length !== 0;
}
export function isObject(obj: unknown): obj is object {
  return obj !== null && typeof obj === "object";
}
//export function isDef(v: unknown): boolean {
//  return typeof v !== "undefined" && v !== null;
//}
export function isDef<Value>(value: Value | undefined | null): value is Value {
  return value !== null && value !== undefined;
}

export function reErrorWithMessage(err: unknown, message: string): Error {
  let out: Error;
  if (!isDef(err)) {
    out = new Error(`${message}`);
  } else if (typeof err === "string") {
    out = new Error(`${message} ${err}`);
  } else if (err instanceof Error) {
    err.message = `${message} ${err.message}`;
    out = err;
  } else {
    out = new Error(`${message} ${stringify(err)}`);
  }
  return out;
}

export interface StringDictionary {
  [index: string]: unknown;
}
export function asStringDictionary(inobj: unknown): StringDictionary {
  if (typeof inobj !== "object") {
    throw new Error(`Expect obj to be object, but was ${stringify(inobj)}`);
  }
  const obj = inobj as StringDictionary;
  return obj;
}

export function doStringGetterSetter(
  inobj: unknown,
  field: string,
  value?: string,
) {
  const hiddenField = `_${field}`;
  const obj = asStringDictionary(inobj);
  if (hasNoArgs(value) || value === null) {
    // passing no args or null effectively unsets field
    obj[hiddenField] = undefined;
  } else if (isStringArg(value)) {
    obj[hiddenField] = value;
  } else {
    throw new Error(
      `${field} value argument is optional or string, but was type ${typeof value}, '${value}' `,
    );
  }

  return inobj;
}
export function doBoolGetterSetter(
  inobj: unknown,
  field: string,
  value?: boolean,
) {
  const hiddenField = `_${field}`;
  const obj = asStringDictionary(inobj);

  if (hasNoArgs(value) || value === null) {
    // passing no args or null effectively unsets field
    obj[hiddenField] = undefined;
  } else if (value === true || value === false) {
    obj[hiddenField] = value;
  } else {
    throw new Error(
      `${field} value argument is optional or boolean, but was type ${typeof value}, '${value}' `,
    );
  }

  return inobj;
}
export function doIntGetterSetter(
  inobj: unknown,
  field: string,
  value?: number,
) {
  const hiddenField = `_${field}`;
  const obj = asStringDictionary(inobj);

  if (hasNoArgs(value) || value === null) {
    // passing no args or null effectively unsets field
    obj[hiddenField] = undefined;
  } else if (isNumArg(value)) {
    obj[hiddenField] = value;
  } else if (isStringArg(value) && Number.isSafeInteger(Number(value))) {
    obj[hiddenField] = parseInt(value);
  } else {
    throw new Error(
      `${field} value argument is optional or integer, but was type ${typeof value}, '${value}' `,
    );
  }

  return inobj;
}
export function doFloatGetterSetter(
  inobj: unknown,
  field: string,
  value?: number,
) {
  const hiddenField = `_${field}`;
  const obj = asStringDictionary(inobj);

  if (hasNoArgs(value) || value === null) {
    // passing no args or null effectively unsets field
    obj[hiddenField] = undefined;
  } else if (isNumArg(value)) {
    obj[hiddenField] = value;
  } else if (isStringArg(value) && Number.isFinite(Number(value))) {
    obj[hiddenField] = parseFloat(value);
  } else {
    throw new Error(
      `value argument is optional or number, but was type ${typeof value}, '${value}' `,
    );
  }

  return obj;
}
export function doMomentGetterSetter(
  inobj: unknown,
  field: string,
  value?: DateTime | string,
) {
  const hiddenField = `_${field}`;
  const obj = asStringDictionary(inobj);

  if (hasNoArgs(value) || value === null) {
    // passing no args or null effectively unsets field
    obj[hiddenField] = undefined;
  } else if (isDef(value) && isObject(value) && DateTime.isDateTime(value)) {
    obj[hiddenField] = value;
  } else if (isDef(value) && DateTime.isDateTime(checkStringOrDate(value))) {
    obj[hiddenField] = checkStringOrDate(value);
  } else {
    throw new Error(
      `${field} value argument is optional, DateTime, date or date string, but was type ${typeof value}, '${stringify(
        value,
      )}' `,
    );
  }

  return obj;
}

/**
 * Converts entire DataView to a string as utf-8.
 *
 * @param   dataView bytes to convert
 * @returns           the string
 */
export function dataViewToString(dataView: DataView): string {
  let out = "";

  for (let i = 0; i < dataView.byteLength; i++) {
    out += String.fromCharCode(dataView.getUint8(i));
  }

  return out;
}

/**
 * Log a message to the console. Put here to limit lint console errors
 * for the times we really do want to use console.log. Will also append a
 * p tag to a div#debug if it exists.
 *
 * @param   msg the message to log
 */
export function log(msg: string): void {
  if (console) {
    // eslint-disable-next-line no-console
    console.log(`${stringify(msg)}`);
  }

  if (typeof document !== "undefined" && document !== null) {
    const p = document.createElement("p");
    p.textContent = `${stringify(msg)}`;
    const divDebug = document.querySelector("div#debug") as HTMLInputElement;
    if (isDef(divDebug)) {
      divDebug.appendChild(p);
    }
  }
}

/**
 * typescript-y check if Error.
 *
 * @param error object that might be an Error
 * @returns true if Error object
 */
export function isError(error: unknown): error is Error {
  return typeof error === "object" && error !== null && error instanceof Error;
}

/**
 * typescript-y convert errors.
 *
 * @param maybeError obejct that might be an Error object
 * @returns an Error object
 */
export function toError(maybeError: unknown): Error {
  if (isError(maybeError)) return maybeError;

  try {
    return new Error(JSON.stringify(maybeError));
  } catch {
    // fallback in case there's an error stringifying the maybeError
    // like with circular references for example.
    return new Error(String(maybeError));
  }
}

export const DEBUG_ELEMENT = "sp-debug";
export class SeisPlotDebugElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    const shadow = this.shadowRoot;
    if (shadow != null) {
      const pre = shadow.appendChild(document.createElement("pre"));
      pre.appendChild(document.createElement("code"));
    }
  }
  getCodeElement() {
    let code = null;
    const shadow = this.shadowRoot;
    if (shadow != null) {
      code = shadow.querySelector("code");
    }
    return code;
  }
  debug(msg: string) {
    const code = this.getCodeElement();
    if (code != null) {
      code.textContent = code.textContent  + msg.trim()+ "\n";
    }
  }
  clear() {
    const code = this.getCodeElement();
    if (code != null) {
      code.innerHTML = "";
    }
  }
}
customElements.define(DEBUG_ELEMENT, SeisPlotDebugElement);

/**
 * Log a warning message to the console. Put here to limit lint console errors
 * for the times we really do want to use console.log. Will also append a
 * p tag to a div#debug if it exists.
 *
 * @param   msg the message to log
 */
export function warn(msg: string): void {
  if (console) {
    // eslint-disable-next-line no-console
    console.warn(`${stringify(msg)}`);
  }

  if (typeof document !== "undefined" && document !== null) {
    document.querySelectorAll(DEBUG_ELEMENT).forEach(spDebug=> {
      const pre = spDebug.appendChild(document.createElement("pre"));
      const code = pre.appendChild(document.createElement("code"));
      code.textContent = `${stringify(msg)}`;
    });
  }
}

/**
 * String representation of input. This is kind of dumb but makes
 *  flow happier.
 *
 * @param value any kind of thing that can be turned into a string
 * @returns a string
 */
export function stringify(value: unknown): string {
  if (typeof value === "string") {
    return value;
  } else if (typeof value === "number") {
    return value.toString();
  } else if (typeof value === "boolean") {
    return value ? "true" : "false";
  } else if (typeof value === "undefined") {
    return "undefined";
  } else if (typeof value === "function") {
    return "function " + value.name;
  } else if (Array.isArray(value)) {
    let s = "[";
    for (let index = 0; index < value.length && index < 3; index++) {
      s = `${s}, ${value[index]}`;
    }
    if (value.length >3) {
      s = `${s}, ...${value.length}`;
    }
    return `${s} ]`;
  } else if (typeof value === "object") {
    if (value) {
      if (DateTime.isDateTime(value)) {
        const dateTimeValue = value as unknown as DateTime;
        // typescript null check
        const s = dateTimeValue.toISO();
        return dateTimeValue.isValid && s
          ? s
          : `Invalid DateTime: ${dateTimeValue.invalidReason}: ${dateTimeValue.invalidExplanation}`;
      } else {
        return `${value?.constructor?.name} ${JSON.stringify(value)}`;
      }
      //} else if (typeof value === 'symbol') {
      //  return value.toString();
    } else {
      return `${value}`;
    }
  } else {
    return "<unknown" + typeof value + "???>";
  }
}

export function isoToDateTime(val: string): DateTime {
  if (val.toLowerCase() === "now") {
    return DateTime.utc();
  }
  return DateTime.fromISO(val, UTC_OPTIONS);
}

/**
 * Create a luxon Interval from a start and end.
 *
 * @param  start         start of the interval as iso string or DateTime
 * @param  end         end of the interval as string or DateTime
 * @returns          the interval
 */
export function startEnd(
  start: string | DateTime,
  end: string | DateTime,
): Interval {
  if (isStringArg(start)) {
    start = isoToDateTime(start);
  }
  if (isStringArg(end)) {
    end = isoToDateTime(end);
  }
  return Interval.fromDateTimes(start, end);
}

/**
 * Create a luxon Interval from a start and a duration. If the duration is negative, the
 * start time will become the end time. This differs from luxon Interval.after which
 * will return an invalid Interval instead.
 *
 * @param  start         start of the interval as iso string or DateTime
 * @param  duration      duration of the interval as iso string, number of seconds, or Duration
 * @returns          the interval
 */
export function startDuration(
  start: string | DateTime,
  duration: string | Duration | number,
): Interval {
  if (isStringArg(start)) {
    start = isoToDateTime(start);
  }
  if (isStringArg(duration)) {
    duration = Duration.fromISO(duration);
  } else if (isNumArg(duration)) {
    duration = Duration.fromMillis(1000 * duration);
  }
  if (duration.valueOf() < 0) {
    return Interval.before(start, duration.negate());
  } else {
    return Interval.after(start, duration);
  }
}

/**
 * Create a luxon Interval from a duration and a end. If the duration is negative, the
 * end time will become the start time. This differs from luxon Interval.before which
 * will return an invalid Interval instead.
 *
 * @param  duration      duration of the interval as iso string, number of seconds, or Duration
 * @param  end         end of the interval as string or DateTime
 * @returns          the interval
 */
export function durationEnd(
  duration: string | Duration | number,
  end: string | DateTime,
): Interval {
  if (isStringArg(end)) {
    end = isoToDateTime(end);
  }
  if (isStringArg(duration)) {
    duration = Duration.fromISO(duration);
  } else if (isNumArg(duration)) {
    duration = Duration.fromMillis(1000 * duration);
  }
  if (duration.valueOf() < 0) {
    return Interval.after(end, duration.negate());
  } else {
    return Interval.before(end, duration);
  }
}

/**
 * Create a luxon Interval from a duration and a center time. The final duration
 * will be twice the input.
 *
 * @param  duration      half duration of the interval as iso string, number of seconds, or Duration
 * @param  end         center of the interval as string or DateTime
 * @returns          the interval
 */
export function centerTimeDuration(
  center: string | DateTime,
  duration: string | Duration | number,
): Interval {
  if (isStringArg(center)) {
    center = isoToDateTime(center);
  }
  if (isStringArg(duration)) {
    duration = Duration.fromISO(duration);
  } else if (isNumArg(duration)) {
    duration = Duration.fromMillis(1000 * duration);
  }
  if (duration.valueOf() < 0) {
    duration = duration.negate();
  }
  return Interval.fromDateTimes(center.minus(duration), center.plus(duration));
}

/**
 * Calculates offset of remote server versus local time. It is assumed that the
 * argument was acquired as close in time to calling this as possible.
 *
 * @param  serverTimeUTC now as reported by remote server
 * @returns offset in seconds to now on local machine
 */
export function calcClockOffset(serverTimeUTC: DateTime): number {
  return DateTime.utc().diff(serverTimeUTC).toMillis() * 1000.0;
}
export const WAY_FUTURE: DateTime = DateTime.fromISO("2500-01-01T00:00:00Z");
export const WAY_PAST: DateTime = DateTime.fromISO("1900-01-01T00:00:00Z");

/**
 * converts the input value is a DateTime, throws Error if not
 * a string, Date or DateTime. Zero length string or "now" return
 * current time.
 *
 * @param d 'now', string time, Date, number of milliseconds since epoch, or DateTime
 * @returns DateTime created from argument
 */
export function checkStringOrDate(d: string | Date | DateTime): DateTime {
  if (DateTime.isDateTime(d)) {
    return d;
  } else if (d instanceof Date) {
    return DateTime.fromJSDate(d, UTC_OPTIONS);
  } else if (isNumArg(d)) {
    return DateTime.fromMillis(d, UTC_OPTIONS);
  } else if (isNonEmptyStringArg(d)) {
    const lc = d.toLowerCase();

    if (d.length === 0 || lc === "now") {
      return DateTime.utc();
    } else {
      return isoToDateTime(d);
    }
  }

  throw new Error(`unknown date type: ${stringify(d)} ${typeof d}`);
}

/**
 * Converts name and value into a html query parameter, with appending ampersand.
 *
 * @param   name parameter name
 * @param   val  parameter value
 * @returns      formated query parameter
 */
export function makeParam(name: string, val: unknown): string {
  return `${name}=${encodeURIComponent(stringify(val))}&`;
}

/**
 * Converts name and value into a parameter line, with appending newline,
 * for including in POST body.
 *
 * @param   name parameter name
 * @param   val  parameter value
 * @returns      formated query parameter
 */
export function makePostParam(name: string, val: unknown): string {
  return name + "=" + stringify(val) + "\n";
}

/**
 * converts to ISO8601 but removes the trailing Z as FDSN web services
 * do not allow that.
 *
 * @param  date DateTime to convert to string
 * @returns ISO8601 without timezone Z
 */
export function toIsoWoZ(date: DateTime): string {
  if (date.isValid) {
    let out = date.toISO();
    if (out == null) {
      throw new Error(`Bad date: ${stringify(date)}`);
    }
    if (out.endsWith("Z")) {
      out = out.substring(0, out.length - 1);
    }
    return out;
  } else {
    throw new Error(`${date.invalidReason}: ${date.invalidExplanation}`);
  }
}

/**
 * Extracts a valid starting DateTime from interval.
 * Throws Error if interval is not valid.
 * @param  interval              luxon Interval
 * @returns          start DateTime
 */
export function validStartTime(interval: Interval): DateTime {
  const d = interval.start;
  if (d == null) {
    throw new Error(`Bad interval: ${stringify(interval)}`);
  }
  return d;
}

/**
 * Extracts a valid ending DateTime from interval.
 * Throws Error if interval is not valid.
 * @param  interval              luxon Interval
 * @returns          end DateTime
 */
export function validEndTime(interval: Interval): DateTime {
  const d = interval.end;
  if (d == null) {
    throw new Error(`Bad interval: ${stringify(interval)}`);
  }
  return d;
}

/**
 * Converts a luxon DateTime to a Javascript Date, checking for null,
 * undefined and isValid first. Throws Error in that case.
 *
 * @param  d  luxon DateTime
 * @returns   Javascript Date
 */
export function toJSDate(d: DateTime | null | undefined) {
  if (!d) {
    throw new Error(`Null/undef DateTime: ${d}`);
  }
  if (!d.isValid) {
    throw new Error(`${d.invalidReason}: ${d.invalidExplanation}`);
  }
  return d.toJSDate();
}

/**
 * Check a Luxon DateTime, Interval or Duration for valid.
 * Throws Error if not. THis is to avoid globally setting
 * luxon's Settings.throwOnInvalid = true;
 * but still throw/catch on invalid dates.
 * @param  d                 luxon object
 * @param  msg               optional message to add to error
 * @returns  passed in object if valid
 */
export function checkLuxonValid(
  d: null | DateTime | Interval | Duration,
  msg?: string,
) {
  if (d == null) {
    const m = msg ? msg : "";
    throw new Error(`Null luxon value: ${d} ${m}`);
  }
  if (!d.isValid) {
    const m = msg ? msg : "";
    throw new Error(
      `Invalid Luxon: ${typeof d} ${d?.constructor?.name} ${d.invalidReason}: ${d.invalidExplanation} ${m}`,
    );
  }
  return d;
}

/**
 * Create string name for a timezone. Uses zone name except for UTC, which
 * returns "UTC".
 *
 * @param  zone  timezone to describe
 * @param  atTime optional time to calc name at ie EST vs EDT
 * @return      string version of zone
 */
export function nameForTimeZone(zone: string|null|Zone, atTime?: DateTime|null): string {
  if (zone == null ||
    (zone instanceof Zone &&
      FixedOffsetZone.utcInstance.equals(zone))) {
    return "UTC";
  } else if (typeof zone === 'string') {
    return zone;
  } else if (zone instanceof Zone) {
    if (atTime != null){
      const ofName = zone.offsetName(atTime.toMillis(), {format: "short"});
      return ofName != null ? ofName : zone.name;
    }
    return zone.name;
  }
  // typescript is weird sometimes...
  return "unknown";
}

/**
 * Utility method to pull raw text result from a url.
 * Result returned is an Promise.
 *
 * @param url the url
 * @returns promise to string result
 */
export function pullText(url: string, timeoutSec?: number): Promise<string> {
  if (!timeoutSec) { timeoutSec = 30;}
  const fetchInit = defaultFetchInitObj(TEXT_MIME);
  return doFetchWithTimeout(url, fetchInit, timeoutSec * 1000).then(
    (response) => {
      if (response.status === 200) {
        return response.text();
      } else {
        throw new Error(`Status not 200: ${response.status}`);
      }
    });
}

/**
 * Utility method to pull raw json result from a url.
 * Result returned is an Promise.
 *
 * @param url the url
 * @returns promise to string result
 */
export function pullJson(url: string, timeoutSec?: number): Promise<Record<string, unknown>> {
  if (!timeoutSec) { timeoutSec = 30;}
  const fetchInit = defaultFetchInitObj(JSON_MIME);
  return doFetchWithTimeout(url, fetchInit, timeoutSec * 1000).then(
    (response) => {
      if (response.status === 200) {
        return response.json() as unknown as Record<string, unknown>;
      } else {
        throw new Error(`Status not 200: ${response.status}`);
      }
    });
}

/**
 * @returns the protocol, http: or https: for the document if possible.
 * Note this includes the colon.
 */
export function checkProtocol(defaultProtocol="http:"): string {
  let _protocol = "http:";
  if (defaultProtocol.startsWith("https")) {
    _protocol = "https:";
  }

  if (
    typeof document !== "undefined" &&
    document !== null &&
    "location" in document &&
    "protocol" in document.location &&
    "https:" === document.location.protocol
  ) {
    _protocol = "https:";
  }

  return _protocol;
}

/**
 * Upgrade url protocol to https if document location is https
 * @param  url  url to upgrade
 * @return     upgraded url
 */
export function fixProtocolInUrl(url: string): string {
  const protocol = checkProtocol();
  if (url.startsWith("http:") && protocol === "https:") {
    return `${protocol}${url.substring(5)}`;
  }
  return url;
}

export const AUTHORIZATION_HEADER = "Authorization";
export function insertAuthorizationToken(headers: Headers, token: string) {
  headers.set(AUTHORIZATION_HEADER, `Bearer ${token}`);
}

export interface FetchInitObject {
  cache: string;
  redirect: string;
  mode: string;
  referrer: string;
  //  [index: string]: string | Record<string, string>;
  headers: Record<string, string>;
  signal?: AbortSignal;
}
/**
 * Create default fetch init object with the given mimeType. Sets
 * no-cache, follow redirects, cors mode, referrer as seisplotjs and
 * mimetype as a header. Note that redirect with POST may fail due to
 * POST being changed to GET on a 301. Fetching with POST may wish
 * to use redirect: "manual" to handle the 301 correctly by POSTing to
 * the new URL.
 *
 *
 * @param   mimeType requested mime type
 * @returns           object with fetch configuration parameters
 */
export function defaultFetchInitObj(mimeType?: string, otherHeaders?: Headers): RequestInit {
  const headers = new Headers();
  if (otherHeaders != null) {
    otherHeaders.forEach( (v,k) => {
      headers.set(k, v);
    });
  }
  if (isStringArg(mimeType)) {
    headers.set("Accept", mimeType);
  }
  const out: RequestInit = {
    cache: "no-cache",
    redirect: "follow",
    mode: "cors",
    referrer: "seisplotjs",
    headers: headers,
  };
  return out;
}
export function cloneFetchInitObj(fetchInit: RequestInit): RequestInit {
  const out = {};
  if (fetchInit) {
    for (const [key, value] of Object.entries(fetchInit)) {
      if (Array.isArray(value)) {
        // @ts-expect-error typescript can't do reflection, but ok for clone
        out[key] = value.slice();
      } else {
        // @ts-expect-error typescript can't do reflection, but ok for clone
        out[key] = value;
      }
    }
  }
  return out;
}

export function errorFetch(
  _url: URL | RequestInfo,
  _init?: RequestInit,
): Promise<Response> {
  throw new Error("There is no fetch!?!?!");
}
export let default_fetch:
  | null
  | ((
      url: URL | RequestInfo,
      init?: RequestInit,
    ) => Promise<Response>) = null;

export function setDefaultFetch(
  fetcher: (
    url: URL | RequestInfo,
    init?: RequestInit,
  ) => Promise<Response>,
) {
  if (fetcher != null) {
    default_fetch = fetcher;
  }
}
export function getFetch(): (
  url: URL | RequestInfo,
  init?: RequestInit,
) => Promise<Response> {
  if (default_fetch != null) {
    return default_fetch;
  } else if (window != null) {
    return (url, init) => { return window.fetch(url, init);};
  } else if (global != null) {
    return global.fetch;
  } else {
    return errorFetch;
  }
}

/**
 * Does a fetch, but times out if it takes too long.
 *
 * @param   url        url to retrieve
 * @param   fetchInit  fetch configuration, initialization
 * @param   timeoutSec maximum time to wait in seconds
 * @param   fetcher optional fetch to use instead of global fetch
 * @returns             promise to the result
 * @throws Error if time out or other failure
 */
export function doFetchWithTimeout(
  url: string | URL,
  fetchInit?: RequestInit|null,
  timeoutSec?: number,
  fetcher?: (
    url: URL | RequestInfo,
    init?: RequestInit,
  ) => Promise<Response>,
): Promise<Response> {
  const controller = new AbortController();
  const signal = controller.signal;

  if (!fetcher) {
    fetcher = getFetch();
  }
  let internalFetchInit = isDef(fetchInit) ? fetchInit : defaultFetchInitObj();
  internalFetchInit = cloneFetchInitObj(internalFetchInit);
  if (
    internalFetchInit.redirect === "follow" &&
    internalFetchInit.method === "POST"
  ) {
    // follow on POST is dangerous if the server returns 301, handle it ourselves
    // note this is assuming that the redirect is a simple http -> https.
    internalFetchInit.redirect = "manual";
  }

  if (!isDef(timeoutSec)) {
    timeoutSec = 30;
  }

  setTimeout(() => controller.abort(), timeoutSec * 1000);
  internalFetchInit.signal = signal;
  let absoluteUrl: URL;

  if (url instanceof URL) {
    absoluteUrl = url;
  } else if (isStringArg(url)) {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      absoluteUrl = new URL(url);
    } else {
      absoluteUrl = new URL(url, document.URL);
    }
  } else {
    throw new Error(`url must be string or URL, ${stringify(url)}`);
  }
  // see if we need to fetch via https due to document being https
  absoluteUrl.protocol = checkProtocol(absoluteUrl.protocol);

  log(
    `attempt to fetch ${internalFetchInit.method ? internalFetchInit.method : ""} ${stringify(
      absoluteUrl,
    )}`,
  );
  /*
  // debug log post data:
  if (internalFetchInit.method === "POST") {
    log(internalFetchInit.body);
  }
  */
  // save fetcher as const so typescript won't think it has become undef
  const fetchForRedirect = fetcher;
  return fetcher(absoluteUrl.href, internalFetchInit)
    .catch((err) => {
      log("fetch failed, possible CORS or PrivacyBadger or NoScript?");
      throw err;
    })
    .then(function (response) {
      if (response.ok || response.status === 404) {
        return response;
      } else if (response.status >= 300 && response.status <= 399) {
        if (
          checkProtocol() === "http:" &&
          absoluteUrl.href.startsWith("http://")
        ) {
          // maybe try https just in case
          const httpsUrl = new URL(`https://${absoluteUrl.href.slice(7)}`);
          const method = internalFetchInit.method
            ? internalFetchInit.method
            : "";
          log(
            `attempt fetch redirect ${response.status} ${method} to ${stringify(httpsUrl)}`,
          );
          return fetchForRedirect(httpsUrl.href, internalFetchInit).then(
            (httpsResponse) => {
              if (httpsResponse.ok || httpsResponse.status === 404) {
                return httpsResponse;
              } else {
                return httpsResponse.text().then((text) => {
                  throw new Error(
                    `fetch response was redirect for http and failed for https. ${response.ok} ${response.status}, ${httpsResponse.ok} ${httpsResponse.status} \n${text}`,
                  );
                });
              }
            },
          );
        }
      }

      return response.text().then((text) => {
        throw new Error(
          `fetch response was not ok. ${response.ok} ${response.status}\n${text}`,
        );
      });
    });
}

/**
 * Allows downloading of in memory data, as ArrayBufferLike, to file as if
 * the user clicked a download link.
 *
 * @param  data               ArrayBufferLike to download
 * @param  filename          default filename
 * @param  mimeType      mimeType, default application/octet-stream
 */
export function downloadBlobAsFile(
  data: Uint8Array<ArrayBuffer>,
  filename: string,
  mimeType = "application/octet-stream",
) {
  if (!data) {
    throw new Error("data is empty");
  }

  if (!filename) filename = "filetodownload.txt";

  const blob = new Blob([data.buffer], { type: mimeType });
  const e = document.createEvent("MouseEvents");
  const a = document.createElement("a");

  a.download = filename;
  a.href = window.URL.createObjectURL(blob);
  a.dataset.downloadurl = [mimeType, a.download, a.href].join(":");
  e.initMouseEvent(
    "click",
    true,
    false,
    window,
    0,
    0,
    0,
    0,
    0,
    false,
    false,
    false,
    false,
    0,
    null,
  );
  a.dispatchEvent(e);
}

/**
 * Recursively calculates the mean of a slice of an array. This helps with
 * very long seismograms to equally weight each sample point without overflowing.
 *
 * @param   dataSlice slice of a seismogram
 * @param   totalPts  number of points in the original seismogram
 * @returns            sum of slice data points divided by totalPts
 */
export function meanOfSlice(
  dataSlice: Int32Array | Float32Array | Float64Array,
  totalPts: number,
): number {
  if (dataSlice.length < 8) {
    return (
      // @ts-expect-error different array types confuses typescript
      dataSlice.reduce(function (acc: number, val: number): number {
        return acc + val;
      }, 0) / totalPts
    );
  } else {
    const byTwo = Math.floor(dataSlice.length / 2);
    return (
      meanOfSlice(dataSlice.slice(0, byTwo), totalPts) +
      meanOfSlice(dataSlice.slice(byTwo, dataSlice.length), totalPts)
    );
  }
}

export const SVG_NS = "http://www.w3.org/2000/svg";
export const XHTML_NS = "http://www.w3.org/1999/xhtml";

export function createSVGElement(name: string): SVGElement {
  return document.createElementNS(SVG_NS, name);
}

export function mightBeXml(buf: ArrayBufferLike): boolean {
  const initialChars = dataViewToString(new DataView(buf.slice(0, 100))).trimStart();
  if ( ! initialChars.startsWith("<?xml ")) {
    return false;
  }
  return true;
}

export function updateVersionText(selector = ".sp_version") {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = version;
  });
}

/**
 * Parses a string of the form 'an+b', where 'a' is a positive integer (can be omitted if 1), 'n' is a
 * literal character, and 'b' is an integer (or omitted for zero). Examples include: '3n+1',
 * 'n', '2n', '4n-2'. The resulting 'b' value will be reduced to its smallest positive form; for
 * example, the previous example would return [4, 2] (-2 % 4 = 2), which is an equivalent representation
 * when considering the bias for an infinite series.
 * @param value String of the form 'an+b'
 * @returns The 'a' and 'b' values parsed and reduced from the given 'value' string, returned as an array
 */
export function anplusb(value: string | number): Array<number> {
  let a = 1;
  let b = 0;
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    // If value is given as a number, return it as 'a'
    a = value;
  } else if (typeof value === "string") {
    // Find values in the format of 'an+b', making a and b optional
    const re = /^(\d*)n(?:([+-]\d+))?$/;
    const m = re.exec(value.replaceAll(/\s/g, ""));
    if (m === null) {
      throw new Error(`Unable to parse as 'an+b' (ex. '3n+1'), got: '${value}'`);
    }
    // If values are defined, parse to integers. Otherwise, keep defaults
    a = m[1] ? +m[1] : a;
    const parsedB = m[2] ? +m[2] : b;
    // When parsing b, b can be a negative value, so we take the positive modulo
    b = parsedB < 0 ? parsedB + a : parsedB;
  }
  return [ a, b ];
}
