import { expect, test } from "vitest";
import { DateTime } from "luxon";
import { FDSNSourceId } from "../../src/fdsnsourceid.mjs";
import { Seismogram } from "../../src/seismogram.mjs";
import { SeismogramSegment } from "../../src/seismogramsegment.mjs";
import { merge, parseDataRecords, toMSeed2 } from "../../src/miniseed.mjs";
import fs from "node:fs";

const id = FDSNSourceId.fromNslc("XX", "TEST", "", "BHZ");
const start = DateTime.fromISO("2025-12-31T18:59:59.750-05:00", {setZone: true});

for (const ArrayType of [Int32Array, Float32Array, Float64Array]) {
  test(`split a ${ArrayType.name} subarray and pad the final record`, () => {
    const values = new ArrayType(111);
    for (let i = 0; i < values.length; i++) values[i] = i / 4 - 13;
    const data = values.subarray(3, 103);
    const seis = Seismogram.fromContiguousData(data, 40, start, id);
    const bytes = toMSeed2(seis, 256);
    const records = parseDataRecords(bytes);
    const capacity = (256 - 64) / data.BYTES_PER_ELEMENT;
    expect(records).toHaveLength(Math.ceil(data.length / capacity));
    expect(bytes.byteLength).toBe(records.length * 256);
    expect(records[0].header.seq).toBe("000001");
    expect(records[1].header.seq).toBe("000002");
    expect(records[1].header.startTime.year).toBe(2026);
    records.forEach((record, i) => {
      expect(record.codes()).toBe("XX.TEST..BHZ");
      expect(record.header.startTime.toMillis()).toBe(start.toMillis() + 25 * i * capacity);
      expect(record.header.sampleRate).toBe(40);
      expect(record.header.littleEndian).toBe(false);
    });
    expect(records.flatMap(r => Array.from(r.decompress()))).toEqual(Array.from(data));
    expect(new Uint8Array(bytes).at(-1)).toBe(0);
  });
}

test("keep gaps and the rate of each segment", () => {
  const first = new SeismogramSegment(new Int32Array(48), 2.5, start, id);
  const next = new SeismogramSegment(new Int32Array([42]), 0.5, start.plus(50000), id);
  const records = parseDataRecords(toMSeed2(new Seismogram([first, next]), 256));
  expect(records.map(r => r.header.numSamples)).toEqual([48, 1]);
  expect(records.map(r => r.header.sampleRate)).toEqual([2.5, 0.5]);
  expect(records[1].header.startTime.toMillis()).toBe(next.startTime.toMillis());
});

test("derive microsecond offsets from the segment origin, without cumulative drift", () => {
  const seis = Seismogram.fromContiguousData(new Int32Array(145), 7,
    DateTime.utc(2026, 1, 1), id);
  const records = parseDataRecords(toMSeed2(seis, 256));
  records.forEach((record, i) => {
    const t = record.header.startBTime;
    expect(t.sec * 1e6 + t.tenthMilli * 100 + t.microsecond).toBe(Math.round(i * 48e6 / 7));
  });
});

test("write a compressed segment without consuming its encoded records", () => {
  const bytes = fs.readFileSync("test/miniseed/CO_JSC.mseed");
  const source = parseDataRecords(Uint8Array.from(bytes).buffer);
  const seis = merge(source);
  const records = parseDataRecords(toMSeed2(seis));
  expect(seis.segments[0].isEncoded()).toBe(true);
  expect(records[0].header.recordSize).toBe(4096);
  expect(records.flatMap(r => Array.from(r.decompress()))).toEqual(
    source.flatMap(r => Array.from(r.decompress())));
});

test("refuse unsupported record sizes, rates and overlong identifiers", () => {
  const data = new Float64Array([1, 2]);
  const seis = Seismogram.fromContiguousData(data, 1, start, id);
  for (const size of [128, 500, 131072]) {
    expect(() => toMSeed2(seis, size)).toThrow(/record size/i);
  }
  const long = FDSNSourceId.fromNslc("XX", "TOOLONG", "", "BHZ");
  expect(() => toMSeed2(Seismogram.fromContiguousData(data, 1, start, long))).toThrow(/station/i);
  expect(() => toMSeed2(Seismogram.fromContiguousData(data, Math.PI, start, id))).toThrow(/rate/i);
});

test("carry rounded BTIME over New Year while retaining the residual microseconds", () => {
  const late = DateTime.utc(2024, 12, 31, 23, 59, 59, 952);
  const seis = Seismogram.fromContiguousData(new Int32Array(49), 1001, late, id);
  const {startBTime: time} = parseDataRecords(toMSeed2(seis, 256))[1].header;
  expect([time.year, time.jday, time.hour, time.min, time.sec]).toEqual([2025, 1, 0, 0, 0]);
  expect(time.tenthMilli).toBe(0);
  expect(time.microsecond).toBe(-48);
});

test("reject a fractional byte count even if its logarithm rounds to an integer", () => {
  const seis = Seismogram.fromContiguousData(new Int32Array([1]), 1, start, id);
  expect(() => toMSeed2(seis, 512.0000000000001)).toThrow(/record size/i);
});

test("do not coerce mixed encoded samples to the first segment type", () => {
  const a = Seismogram.fromContiguousData(new Int32Array([1]), 1, start, id);
  const b = Seismogram.fromContiguousData(new Float64Array([0.25]), 1, start.plus(1000), id);
  const parts = [a, b].map(s => parseDataRecords(toMSeed2(s))[0].asEncodedDataSegment());
  const mixed = new Seismogram(new SeismogramSegment(parts, 1, start, id));
  expect(() => toMSeed2(mixed)).toThrow(/mixed/i);
});
