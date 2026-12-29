/*
 * Philip Crotwell
 * University of South Carolina, 2019
 * https://www.seis.sc.edu
 */

import { DateTime, Duration } from "luxon";
import { FDSNSourceId } from "./fdsnsourceid.mjs";
import { SeismogramSegment } from "./seismogramsegment.mjs";
import { Seismogram } from "./seismogram.mjs";
import { EncodedDataSegment, INTEGER, FLOAT, DOUBLE } from "./seedcodec.mjs";
import { isDef, isNonEmptyStringArg, UTC_OPTIONS } from "./util.mjs";
export const MINISEED_MIME = "application/vnd.fdsn.mseed";
// type codes as number (ascii)
export const R_TYPECODE: number = "R".charCodeAt(0);
export const D_TYPECODE: number = "D".charCodeAt(0);
export const Q_TYPECODE: number = "Q".charCodeAt(0);
export const M_TYPECODE: number = "M".charCodeAt(0);

// The fixed header and blockettes 1000 and 1001 fit in 64 bytes.
const DATA_OFFSET = 64;

/** Use a signed SEED factor/multiplier pair without rounding the sample rate. */
function rateFactors(rate: number): [number, number] {
  for (let denominator = 1; denominator <= 32767; denominator++) {
    const numerator = Math.round(rate * denominator);
    if (numerator > 32767) break;
    if (numerator > 0 && numerator / denominator === rate) {
      return [numerator, denominator === 1 ? 1 : -denominator];
    }
  }
  throw new Error(`Unsupported miniSEED 2 sample rate: ${rate}`);
}

function seedCode(name: string, code: string | null, width: number): string {
  const value = code ?? "";
  if (value.length > width || !/^[!-~]*$/.test(value)) {
    throw new Error(`Invalid miniSEED 2 ${name} code: ${value}`);
  }
  return value.padEnd(width);
}

/**
 * Write a seismogram as fixed-length, big-endian miniSEED 2 data records.
 * Each segment starts a new record. Samples are stored uncompressed as
 * Int32, Float32 or Float64. Record times are derived from the segment's
 * Luxon start time, so this does not restore sub-millisecond source times
 * or preserve flags and other metadata from the original records.
 *
 * @param seis waveform with SEED-compatible channel codes and a sample rate
 *   representable as a ratio of positive signed 16-bit integers
 * @param recordSize bytes per record, a power of two from 256 through 65536
 * @returns bytes ready to write to a file or Blob
 */
export function toMSeed2(seis: Seismogram, recordSize = 4096): ArrayBuffer {
  const exponent = Math.log2(recordSize);
  if (!Number.isInteger(recordSize) || !Number.isInteger(exponent) ||
      exponent < 8 || exponent > 16) {
    throw new Error(`Invalid miniSEED 2 record size: ${recordSize}`);
  }

  const segments = seis.segments.map(seg => {
    // Decoding chooses the sample type from the first encoded block.
    if (seg.isEncoded()) {
      const types = seg.getEncoded().map(({ compressionType: code }) =>
        code === FLOAT || code === DOUBLE ? code : INTEGER,
      );
      if (new Set(types).size > 1) {
        throw new Error("Cannot write a segment with mixed sample types");
      }
    }
    // Decode a copy so writing does not consume an encoded segment.
    const data = seg.isEncoded() ? seg.clone().y : seg.y;
    const capacity = (recordSize - DATA_OFFSET) / data.BYTES_PER_ELEMENT;
    const codes = seedCode("station", seg.stationCode, 5) +
      seedCode("location", seg.locationCode, 2) +
      seedCode("channel", seg.channelCode, 3) +
      seedCode("network", seg.networkCode, 2);
    return { seg, data, capacity, codes };
  });
  const records = segments.reduce(
    (n, { data, capacity }) => n + Math.ceil(data.length / capacity), 0,
  );
  const bytes = new ArrayBuffer(records * recordSize);
  let index = 0;
  for (const { seg, data, capacity, codes } of segments) {
    const [factor, multiplier] = rateFactors(seg.sampleRate);
    const encoding = data instanceof Int32Array ? INTEGER :
      data instanceof Float32Array ? FLOAT : DOUBLE;
    for (let first = 0; first < data.length; first += capacity) {
      const count = Math.min(capacity, data.length - first);
      const view = new DataView(bytes, index * recordSize, recordSize);
      const sequence = String(index % 999999 + 1).padStart(6, "0");
      const text = sequence + "D " + codes;
      for (let i = 0; i < text.length; i++) view.setUint8(i, text.charCodeAt(i));

      // Round once from the segment origin. Carry whole milliseconds before
      // writing BTIME so a carry over midnight also updates the year/day.
      const micros = Math.round(first * 1e6 / seg.sampleRate);
      const ticks = Math.round(micros / 100);
      const residual = micros - ticks * 100;
      const time = seg.startTime.toUTC().plus(Math.floor(ticks / 10));
      if (!time.isValid || time.year < 1900 || time.year > 2055) {
        throw new Error("Start time outside the supported miniSEED 2 year range");
      }
      view.setUint16(20, time.year);
      view.setUint16(22, time.ordinal);
      view.setUint8(24, time.hour);
      view.setUint8(25, time.minute);
      view.setUint8(26, time.second);
      view.setUint16(28, time.millisecond * 10 + ticks % 10);
      view.setUint16(30, count);
      view.setInt16(32, factor);
      view.setInt16(34, multiplier);
      view.setUint8(39, residual ? 2 : 1);
      view.setUint16(44, DATA_OFFSET);
      view.setUint16(46, 48);

      view.setUint16(48, 1000);
      view.setUint8(52, encoding);
      view.setUint8(53, 1); // big endian
      view.setUint8(54, exponent);
      if (residual) {
        view.setUint16(50, 56);
        view.setUint16(56, 1001);
        view.setInt8(61, residual);
      }

      for (let i = 0; i < count; i++) {
        const offset = DATA_OFFSET + i * data.BYTES_PER_ELEMENT;
        const sample = data[first + i];
        if (encoding === INTEGER) view.setInt32(offset, sample);
        else if (encoding === FLOAT) view.setFloat32(offset, sample);
        else view.setFloat64(offset, sample);
      }
      index++;
    }
  }
  return bytes;
}

/**
 * parse arrayBuffer into an array of DataRecords.
 *
 * @param arrayBuffer bytes to parse
 * @returns arry of data records
 */
export function parseDataRecords(arrayBuffer: ArrayBufferLike): Array<DataRecord> {
  const dataRecords = [];
  let offset = 0;

  while (offset < arrayBuffer.byteLength) {
    const dataView = new DataView(arrayBuffer, offset);
    const dr = parseSingleDataRecord(dataView);
    dataRecords.push(dr);
    offset += dr.header.recordSize;
  }

  return dataRecords;
}

/**
 * parse a single DataRecord starting at the beginning of the DataView.
 * Currently only some blockettes are parsed, 100, 1000, 1001, others are separated,
 * but left as just a DataView.
 *
 * @param dataView bytes as DataView
 * @returns data record
 */
export function parseSingleDataRecord(dataView: DataView): DataRecord {
  const header = parseSingleDataRecordHeader(dataView);
  const data = new DataView(
    dataView.buffer,
    dataView.byteOffset + header.dataOffset,
    header.recordSize - header.dataOffset,
  );
  return new DataRecord(header, data);
}

/**
 * parse the DataHeader from a single DataRecord starting at the beginning of the DataView.
 *
 * @param dataView bytes as DataView
 * @returns data record header
 */
export function parseSingleDataRecordHeader(dataView: DataView): DataHeader {
  if (dataView.byteLength < 47) {
    throw new Error(
      `Not enought bytes for header, need 47, found ${dataView.byteLength}`,
    );
  }

  const out = new DataHeader();
  out.seq = makeString(dataView, 0, 6);
  out.typeCode = dataView.getUint8(6);
  out.continuationCode = dataView.getUint8(7);
  out.staCode = makeString(dataView, 8, 5);
  out.locCode = makeString(dataView, 13, 2);
  out.chanCode = makeString(dataView, 15, 3);
  out.netCode = makeString(dataView, 18, 2);
  out.startBTime = parseBTime(dataView, 20);
  const headerByteSwap = checkByteSwap(out.startBTime);

  if (headerByteSwap) {
    out.startBTime = parseBTime(dataView, 20, headerByteSwap);
  }

  out.numSamples = dataView.getInt16(30, headerByteSwap);
  out.sampRateFac = dataView.getInt16(32, headerByteSwap);
  out.sampRateMul = dataView.getInt16(34, headerByteSwap);
  out.activityFlags = dataView.getUint8(36);
  out.ioClockFlags = dataView.getUint8(37);
  out.dataQualityFlags = dataView.getUint8(38);
  out.numBlockettes = dataView.getUint8(39);
  out.timeCorrection = dataView.getInt32(40, headerByteSwap);
  out.dataOffset = dataView.getUint16(44, headerByteSwap);
  if (out.dataOffset < 0 && out.numSamples > 0) {
    throw new Error(
      `Offset to data is negative: ${out.dataOffset} but there are ${out.numSamples} samples`,
    );
  }
  out.blocketteOffset = dataView.getUint16(46, headerByteSwap);
  let offset = out.blocketteOffset;
  if (offset < 0) {
    throw new Error(
      `Offset to first blockette is negative: ${offset}`,
    );
  }
  out.blocketteList = [];
  out.recordSize = 4096;
  out.sampleRate = out.calcSampleRate();

  for (let i = 0; i < out.numBlockettes; i++) {
    let nextOffset = dataView.getUint16(offset + 2, headerByteSwap);
    if (nextOffset === 0) {
      // last blockette
      nextOffset = out.dataOffset;
    } else if (nextOffset < offset) {
      throw new Error(
        `Offset to next blockette is before current offset: ${nextOffset} < ${offset}`,);
    } else if (nextOffset > out.recordSize) {
      throw new Error(
        `Offset to next blockette is past record size: ${nextOffset} > ${out.recordSize}`,
      );
    } else if (nextOffset > out.dataOffset) {
      throw new Error(
        `Offset to next blockette is past data offset: ${nextOffset} > ${out.dataOffset}`,
      );
    }


    const blockette = parseBlockette(
      dataView,
      offset,
      nextOffset - offset,
      headerByteSwap,
    );
    out.blocketteList.push(blockette);
    offset = nextOffset;

    if (blockette instanceof Blockette1000) {
      out.recordSize = 1 << blockette.dataRecordLengthByte;
      out.encoding = blockette.encoding;
      out.littleEndian = blockette.wordOrder === 0;
    } else if (blockette instanceof Blockette1001) {
      out.startBTime.microsecond = blockette.microsecond;
    } else if (blockette instanceof Blockette100) {
      out.sampleRate = blockette.sampleRate;
    }
  }
  // startTime and endTime are calculated lazily on first access
  return out;
}

/**
 * parses a Blockette within the DataView.
 *
 * @param  dataView containing the data
 * @param  offset offset into the DataView to start
 * @param  length size in bytes of the Blockette
 * @param headerByteSwap true if byte swapping is needed
 * @returns Blockette instance
 */
export function parseBlockette(
  dataView: DataView,
  offset: number,
  length: number,
  headerByteSwap: boolean,
): Blockette {
  if (offset < 0) {
      throw new Error(
        `blockette offset is negative: ${offset}`,
      );
  }
  if (length < 0) {
      throw new Error(
        `blockette length is negative: ${length}`,
      );
  }
  const type = dataView.getUint16(offset, headerByteSwap);
  const body = new DataView(
    dataView.buffer,
    dataView.byteOffset + offset,
    length,
  );

  if (type === 1000) {
    const encoding = body.getUint8(4);
    const wordOrder = body.getUint8(5);
    const dataRecordLengthByte = body.getUint8(6);
    return new Blockette1000(
      type,
      body,
      encoding,
      dataRecordLengthByte,
      wordOrder,
    );
  } else if (type === 1001) {
    const timeQual = body.getUint8(4);
    const microsecond = body.getInt8(5);
    //const reserved = body.getUint8(6)
    const frameCount = body.getUint8(7);
    return new Blockette1001(type, body, timeQual, microsecond, frameCount);
  } else if (type === 100) {
    const sampleRate = body.getFloat32(4);
    const flags = body.getUint8(8);
    return new Blockette100(type, body, sampleRate, flags);
  } else {
    return new Blockette(type, body);
  }
}

/**
 * Represents a SEED Data Record, with header, blockettes and data.
 */
export class DataRecord {
  header: DataHeader;
  data: DataView;

  constructor(header: DataHeader, data: DataView) {
    this.header = header;
    this.data = data;
  }

  /**
   * Decompresses the data , if the compression type is known.
   *
   * @returns decompressed data
   */
  decompress(): Int32Array | Float32Array | Float64Array {
    return this.asEncodedDataSegment().decode();
  }

  asEncodedDataSegment(): EncodedDataSegment {
    return new EncodedDataSegment(
      this.header.encoding,
      this.data,
      this.header.numSamples,
      this.header.littleEndian,
    );
  }

  /**
   * Concatenates the net, station, loc and channel codes,
   * separated by the given seperator, or periods if not given.
   *
   * @param sep optional separater, defaults to .
   * @returns string of codes
   */
  codes(sep?: string): string {
    if (!isNonEmptyStringArg(sep)) {
      sep = ".";
    }

    return (
      this.header.netCode +
      sep +
      this.header.staCode +
      sep +
      this.header.locCode +
      sep +
      this.header.chanCode
    );
  }
}

/**
 * Represents the header part of the DataRecord, including all the actual
 *  fixed header plus fields pulled from a blockette 1000 if present.
 */
export class DataHeader {
  seq: string;
  typeCode: number;
  continuationCode: number;
  staCode: string;
  locCode: string;
  chanCode: string;
  netCode: string;
  startBTime: BTime;
  numSamples: number;
  encoding: number;
  littleEndian: boolean;
  sampRateFac: number;
  sampRateMul: number;
  sampleRate: number;
  activityFlags: number;
  ioClockFlags: number;
  dataQualityFlags: number;
  numBlockettes: number;
  timeCorrection: number;
  dataOffset: number;
  blocketteOffset: number;
  recordSize: number;
  blocketteList: Array<Blockette>;
  _startTime: DateTime | null;
  _endTime: DateTime | null;

  constructor() {
    this.seq = "      ";
    this.typeCode = 68; // D

    this.continuationCode = 32; // space

    this.staCode = "";
    this.locCode = "";
    this.chanCode = "";
    this.netCode = "";
    this.startBTime = new BTime(1900, 1, 0, 0, 0, 0);
    this.numSamples = 0;
    this.sampRateFac = 0;
    this.sampRateMul = 0;
    this.activityFlags = 0;
    this.ioClockFlags = 0;
    this.dataQualityFlags = 0;
    this.numBlockettes = 0;
    this.timeCorrection = 0;
    this.dataOffset = 0;
    this.blocketteOffset = 0;
    this.blocketteList = [];
    this.recordSize = 4096;
    this.encoding = 0;
    this.littleEndian = false;
    this.sampleRate = 0;
    this._startTime = null;
    this._endTime = null;
  }

  /**
   * Start time of the record, with the time correction applied if the
   * activity flags indicate it has not already been applied. Calculated
   * from startBTime on first access, as creating a DateTime is slow.
   *
   * @returns start time as DateTime
   */
  get startTime(): DateTime {
    if (this._startTime == null) {
      let corrBtime = this.startBTime;
      if ((this.activityFlags & 2) === 0 && this.timeCorrection !== 0) {
        // time correction not yet applied
        corrBtime = corrBtime.applyTimeCorrection(this.timeCorrection);
      }
      this._startTime = corrBtime.toDateTime();
    }
    return this._startTime;
  }

  /**
   * Sets the start time, also clears the end time so it will be
   * recalculated from the new start time.
   *
   * @param d new start time
   */
  set startTime(d: DateTime) {
    this._startTime = d;
    this._endTime = null;
  }

  /**
   * Time of the last sample in the record, calculated on first access.
   *
   * @returns end time as DateTime
   */
  get endTime(): DateTime {
    if (this._endTime == null) {
      // sampleRate is zero only for an unparsed default header
      this._endTime = this.sampleRate === 0 ? this.startTime :
        this.timeOfSample(this.numSamples - 1);
    }
    return this._endTime;
  }

  toString(): string {
    return `${this.netCode}.${this.staCode}.${this.locCode}.${this.chanCode} ${this.startTime.toISO()} ${String(this.encoding)}`;
  }

  /**
   * Calculates the sample rate in hertz from the sampRateFac and sampRateMul
   * parameters. This.sampleRate value is set to this value at construction.
   *
   * @returns sample rate
   */
  calcSampleRate(): number {
    const factor = this.sampRateFac;
    const multiplier = this.sampRateMul;
    let sampleRate = 10000.0; // default (impossible) value;

    if (factor * multiplier !== 0.0) {
      // in the case of log records
      sampleRate =
        Math.pow(Math.abs(factor), factor / Math.abs(factor)) *
        Math.pow(Math.abs(multiplier), multiplier / Math.abs(multiplier));
    }

    return sampleRate;
  }

  /**
   * Calculates the time of the i-th sample in the record, zero based,
   *  so timeOfSample(0) is the start and timeOfSample(this.numSamples-1) is end.
   *
   * @param i sample index
   * @returns time at i-th sample as DateTime
   */
  timeOfSample(i: number): DateTime {
    return this.startTime.plus(
      Duration.fromMillis((1000 * i) / this.sampleRate),
    ); //seconds
  }
}

export class Blockette {
  type: number;
  body: DataView;

  constructor(type: number, body: DataView) {
    this.type = type;
    this.body = body;
  }
}
export class Blockette1000 extends Blockette {
  encoding: number;
  dataRecordLengthByte: number;
  wordOrder: number;

  constructor(
    type: number,
    body: DataView,
    encoding: number,
    dataRecordLengthByte: number,
    wordOrder: number,
  ) {
    super(type, body);

    if (type !== 1000) {
      throw new Error("Not a blockette1000: " + this.type);
    }

    this.encoding = encoding;
    this.dataRecordLengthByte = dataRecordLengthByte;
    this.wordOrder = wordOrder;
  }
}
export class Blockette1001 extends Blockette {
  timeQual: number;
  microsecond: number;
  frameCount: number;

  constructor(
    type: number,
    body: DataView,
    timeQual: number,
    microsecond: number,
    frameCount: number,
  ) {
    super(type, body);

    if (type !== 1001) {
      throw new Error("Not a blockette1001: " + this.type);
    }

    this.timeQual = timeQual;
    this.microsecond = microsecond;
    this.frameCount = frameCount;
  }
}
export class Blockette100 extends Blockette {
  sampleRate: number;
  flags: number;

  constructor(type: number, body: DataView, sampleRate: number, flags: number) {
    super(type, body);

    if (type !== 100) {
      throw new Error("Not a blockette100: " + this.type);
    }

    this.sampleRate = sampleRate;
    this.flags = flags;
  }
}

function makeString(
  dataView: DataView,
  offset: number,
  length: number,
): string {
  let out = "";

  for (let i = offset; i < offset + length; i++) {
    const charCode = dataView.getUint8(i);

    if (charCode > 31) {
      out += String.fromCharCode(charCode);
    }
  }

  return out.trim();
}

export function parseBTime(
  dataView: DataView,
  offset: number,
  byteSwap?: boolean,
): BTime {
  if (!isDef(byteSwap)) {
    byteSwap = false;
  }

  const year = dataView.getInt16(offset, byteSwap);
  const jday = dataView.getInt16(offset + 2, byteSwap);
  const hour = dataView.getInt8(offset + 4);
  const min = dataView.getInt8(offset + 5);
  const sec = dataView.getInt8(offset + 6);
  // byte 7 unused, alignment
  const tenthMilli = dataView.getInt16(offset + 8, byteSwap);
  return new BTime(year, jday, hour, min, sec, tenthMilli);
}
export class BTime {
  year: number;
  jday: number;
  hour: number;
  min: number;
  sec: number;
  tenthMilli: number;
  microsecond: number; // -50 to 49, not part of BTime proper, but added in case of B1001

  length: number;

  constructor(
    year: number,
    jday: number,
    hour: number,
    min: number,
    sec: number,
    tenthMilli: number,
  ) {
    this.length = 10;
    this.year = year;
    this.jday = jday;
    this.hour = hour;
    this.min = min;
    this.sec = sec;
    this.tenthMilli = tenthMilli;
    this.microsecond = 0;
  }

  toString(): string {
    return (
      this.year +
      "-" +
      this.jday +
      " " +
      this.hour +
      ":" +
      this.min +
      ":" +
      this.sec +
      "." +
      this.tenthMilli.toFixed().padStart(4, "0") +
      " " +
      (this.microsecond !== 0 ? `usec: ${this.microsecond} ` : "") +
      "iso: " +
      this.toDateTime().toISO()
    );
  }

  /**
   * Converts this BTime to a luxon utc DateTime. Note DateTime's precision
   * is limited to milliseconds and leap seconds are not supported,
   * ie 60 seconds returns DateTime.invalid.
   *
   * @returns         BTime as a DateTime
   */
  toDateTime(): DateTime {
    const millis = Math.round((this.tenthMilli + this.microsecond/100) / 10);
    if (this.sec === 60) {
      // luxon doesn't handle leap seconds, so invalid???
      return DateTime.invalid(
        "Leap seconds not supported",
        `seconds value ${this.sec} is a leap second, but luxon does not support`,
      );
    }
    const d = DateTime.fromObject(
      {
        year: this.year,
        ordinal: this.jday,
        hour: this.hour,
        minute: this.min,
        second: this.sec,
        millisecond: 0,
      },
      UTC_OPTIONS,
    ).plus(millis);
    return d;
  }


  applyTimeCorrection(tenthMilliCorr: number): BTime {
    let corrStartTime = DateTime.fromObject(
      {
        year: this.year,
        ordinal: this.jday,
        hour: this.hour,
        minute: this.min,
        second: this.sec,
        millisecond: 0,
      },
      UTC_OPTIONS,
    );
    const corrTenthSeconds = this.tenthMilli+tenthMilliCorr;
    const millis = Math.floor(corrTenthSeconds / 10);
    corrStartTime = corrStartTime.plus(millis);
    const corrBTime = BTime.fromDateTime(corrStartTime);
    const tMilliRemainder = corrTenthSeconds-millis*10;

    corrBTime.tenthMilli += tMilliRemainder;
    corrBTime.microsecond = this.microsecond; // no change
    return corrBTime;
  }

  static fromDateTime(d: DateTime): BTime {
    const bTime = new BTime(d.year, d.ordinal, d.hour, d.minute, d.second, d.millisecond*10);
    return bTime;
  }
}

/**
 * Sanity checks on a BTime to see if a record might be in the wrong byte order
 * and so need to be byte swapped before parsing. Checks year betwee 1960 and 2055.
 *
 * Note from the Java seisFile package that is helpful:
 *
 * Time capsule: note that year 2056 as a short byte swaps to itself, so whomever
 * is maintaining this code off in the distant future, 49 years from now as
 * I write this in 2007, should find some other header to use for byte swap checking!
 *
 * Also, 1800 swaps to 2055, so careful on the low end as well.
 * Other swaps that overlap (in 1800 to 2500 range) are:
 * 1800  2055
 * 1801  2311
 * 2055  1800
 * 2056  2056
 * 2057  2312
 * 2311  1801
 * 2312  2057
 * 2313  2313
 *
 * So, 1802 to 2310 are a safe "good" year range, with the exception of 2056
 *
 * Using the jday helps but isn't definitive as 1 byte swaps to 256,
 * 256 to 1 and 257 to itself.
 * Similar tenthmilli has same as jday as well as 3 swaps to 768
 *
 * If mseed was going to support little endian headers they should have put in a damn flag!
 *  - HPC

 *
 * @param   bTime  time
 * @returns        true is byte order appears to be wrong, false if it seems ok
 */
export function checkByteSwap(bTime: BTime): boolean {
  // IRIS syngine uses 1900-01-01 start if no eq
  // libmseed uses year in 1900 to 2100, but notes 2056 is problematic
  return bTime.year < 1900 || bTime.year > 2055;
}

/**
 * Determines if two DataRecords are contiguous, ie if the second starts
 * after the end of the first and the start time of the second is within
 * 1.5 times the sample period of the end of the first.
 *
 * @param dr1 first data record
 * @param dr2 seconds data record
 * @returns true if contiguous
 */
export function areContiguous(dr1: DataRecord, dr2: DataRecord): boolean {
  const h1 = dr1.header;
  const h2 = dr2.header;
  return (
    h1.endTime < h2.startTime &&
    h1.endTime.valueOf() + (1000 * 1.5) / h1.sampleRate > h2.startTime.valueOf()
  );
}

/**
 * Concatentates a sequence of DataRecords into a single seismogram object.
 * Assumes that they are all contiguous and in order. Header values from the first
 * DataRecord are used.
 *
 * @param contig array of data records
 * @returns SeismogramSegment instance
 */
export function createSeismogramSegment(
  contig: Array<DataRecord> | DataRecord,
): SeismogramSegment {
  if (!Array.isArray(contig)) {
    contig = [contig];
  }

  const contigData = contig.map((dr) => dr.asEncodedDataSegment());
  const out = new SeismogramSegment(
    contigData,
    contig[0].header.sampleRate,
    contig[0].header.startTime,
    FDSNSourceId.fromNslc(
      contig[0].header.netCode,
      contig[0].header.staCode,
      contig[0].header.locCode,
      contig[0].header.chanCode,
    ),
  );
  return out;
}

/**
 * Merges data records into a Seismogram object, each of
 * which consists of SeismogramSegment objects
 * containing the data as EncodedDataSegment objects. DataRecords are
 * sorted by startTime.
 * This assumes all data records are from the same channel, byChannel
 * can be used first if multiple channels may be present. It also
 * assumes that new seismograms should not be created for gaps, for example
 * when getting data from the same channel for multiple earthquakes.
 *
 * @param drList array of data records
 * @returns Seismogram instance
 */
export function merge(drList: Array<DataRecord>): Seismogram {
  return new Seismogram(mergeSegments(drList));
}

/**
 * merges contiguous DataRecords into SeismogramSegments.
 *
 * @param drList array of data records
 * @returns array of SeismogramSegments for contiguous data
 */
export function mergeSegments(
  drList: Array<DataRecord>,
): Array<SeismogramSegment> {
  const out = [];
  let currDR;
  drList.sort(function (a, b) {
    return a.header.startTime.toMillis() - b.header.startTime.toMillis();
  });
  let contig: Array<DataRecord> = [];

  for (let i = 0; i < drList.length; i++) {
    currDR = drList[i];

    if (contig.length === 0) {
      contig.push(currDR);
    } else if (areContiguous(contig[contig.length - 1], currDR)) {
      contig.push(currDR);
    } else {
      //found a gap
      out.push(createSeismogramSegment(contig));
      contig = [currDR];
    }
  }

  if (contig.length > 0) {
    // last segment
    out.push(createSeismogramSegment(contig));
  }

  return out;
}

/**
 * Splits a list of data records by channel code, returning a Map
 * with each NSLC string mapped to an array of data records.
 *
 * @param drList array of data records
 * @returns map of arrays of data records keyed by channel
 */
export function byChannel(
  drList: Array<DataRecord>,
): Map<string, Array<DataRecord>> {
  const out: Map<string, Array<DataRecord>> = new Map();
  let key;

  for (let i = 0; i < drList.length; i++) {
    const currDR = drList[i];
    key = currDR.codes();
    let drArray = out.get(key);

    if (!drArray) {
      drArray = [currDR];
      out.set(key, drArray);
    } else {
      drArray.push(currDR);
    }
  }

  return out;
}

/**
 * splits the DataRecords by channel and creates a single
 * SeismogramSegment for each contiguous window from each channel.
 *
 * @param   drList DataRecords array
 * @returns         Array of SeismogramSegment
 */
export function seismogramSegmentPerChannel(
  drList: Array<DataRecord>,
): Array<SeismogramSegment> {
  let out = new Array<SeismogramSegment>(0);
  const byChannelMap = byChannel(drList);
  byChannelMap.forEach(
    (segments) => (out = out.concat(mergeSegments(segments))),
  );
  return out;
}
/**
 * splits the DataRecords by channel and creates a single
 * Seismogram for each channel.
 *
 * @param   drList DataRecords array
 * @returns         Array of Seismogram
 */
export function seismogramPerChannel(
  drList: Array<DataRecord>,
): Array<Seismogram> {
  const out: Array<Seismogram> = [];
  const byChannelMap = byChannel(drList);
  byChannelMap.forEach((segments) => out.push(merge(segments)));
  return out;
}
