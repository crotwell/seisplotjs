import {describe, expect, test} from 'vitest';

import * as miniseed from "../src/miniseed.mjs";
import * as seedcodec from "../src/seedcodec.mjs";

import fs from "fs";

// steim1_test.ms2 and steim2_test.ms2 contain testSequence(2000, maxAmp)
// packed into 512 byte records, with maxAmp 2**30 for steim1 and 2**28 for
// steim2. The varying amplitude exercises every difference size in both
// encodings.
const NUM_SAMPLES = 2000;

function testSequence(numSamples: number, maxAmp: number): Int32Array {
  const amps = [3, 7, 15, 31, 100, 500, 16000, 500000, maxAmp];
  const out = new Int32Array(numSamples);
  let seed = 42;
  for (let i = 0; i < numSamples; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const amp = amps[Math.floor(i / 25) % amps.length];
    out[i] = Math.round((seed / 0x7fffffff - 0.5) * amp);
  }
  return out;
}

function loadRecords(filename: string): Array<miniseed.DataRecord> {
  const mseedData = fs.readFileSync(filename);
  const ab = mseedData.buffer.slice(mseedData.byteOffset, mseedData.byteOffset + mseedData.byteLength);
  return miniseed.parseDataRecords(ab);
}

describe.each([
  ["test/miniseed/steim1_test.ms2", seedcodec.STEIM1, 2**30],
  ["test/miniseed/steim2_test.ms2", seedcodec.STEIM2, 2**28],
])("decode %s", (filename, encoding, maxAmp) => {
  const expected = testSequence(NUM_SAMPLES, maxAmp);
  const records = loadRecords(filename);

  test("all samples match", () => {
    let offset = 0;
    for (const dr of records) {
      expect(dr.header.encoding).toEqual(encoding);
      const decomp = dr.decompress();
      expect(decomp).toBeInstanceOf(Int32Array);
      expect(Array.from(decomp)).toEqual(Array.from(expected.slice(offset, offset+decomp.length)));
      offset += decomp.length;
    }
    expect(offset).toEqual(NUM_SAMPLES);
  });

  test("nonzero bias", () => {
    // with a bias, first sample is bias + d(0) instead of X(0)
    const dr = records[1];
    const decomp = dr.decompress();
    const bias = 1000;
    const decode = encoding === seedcodec.STEIM1 ? seedcodec.decodeSteim1 : seedcodec.decodeSteim2;
    const fromBias = decode(dr.data, dr.header.numSamples, dr.header.littleEndian, bias);
    // d(0) is 0 in these records, so first sample is just the bias
    expect(fromBias[0]).toEqual(bias);
    for (let i = 1; i < decomp.length; i++) {
      expect(fromBias[i]-fromBias[i-1]).toEqual(decomp[i]-decomp[i-1]);
    }
  });

  test("too many samples throws", () => {
    const dr = records[0];
    const decode = encoding === seedcodec.STEIM1 ? seedcodec.decodeSteim1 : seedcodec.decodeSteim2;
    expect(() => decode(dr.data, dr.header.numSamples+1, dr.header.littleEndian, 0))
      .toThrow(seedcodec.CodecException);
  });
});
