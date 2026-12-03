/*
 * Philip Crotwell
 * University of South Carolina, 2019
 * https://www.seis.sc.edu
 */
// converted from Steim2.java in seedCodec
// https://github.com/crotwell/seedcodec/
// constants for compression types

/** ascii */
export const ASCII = 0;

/** 16 bit integer, or java short */
export const SHORT = 1;

/** 24 bit integer */
export const INT24 = 2;

/** 32 bit integer, or java int */
export const INTEGER = 3;

/** ieee float */
export const FLOAT = 4;

/** ieee double*/
export const DOUBLE = 5;

/** Steim1 compression */
export const STEIM1 = 10;

/** Steim2 compression */
export const STEIM2 = 11;

/** CDSN 16 bit gain ranged */
export const CDSN = 16;

/** (A)SRO */
export const SRO = 30;

/** DWWSSN 16 bit */
export const DWWSSN = 32;
export class CodecException extends Error {
  constructor(message: string) {
    super(message);
    this.message = message;
    this.name = "CodecException";
  }
}
export class UnsupportedCompressionType extends Error {
  constructor(message: string) {
    super(message);
    this.message = message;
    this.name = "UnsupportedCompressionType";
  }
}
export function isFloatCompression(compressionType: number): boolean {
  if (compressionType === FLOAT || compressionType === DOUBLE) {
    return true;
  }

  return false;
}

/**
 * A holder for compressed data independent of the file format.
 */
export class EncodedDataSegment {
  compressionType: number;
  dataView: DataView;
  numSamples: number;
  littleEndian: boolean;

  constructor(
    compressionType: number,
    dataView: DataView,
    numSamples: number,
    littleEndian: boolean,
  ) {
    this.compressionType = compressionType;
    this.dataView = dataView;
    this.numSamples = numSamples;
    this.littleEndian = littleEndian;
  }

  isFloatCompression(): boolean {
    return isFloatCompression(this.compressionType);
  }

  decode(): Int32Array | Float32Array | Float64Array {
    return decompress(
      this.compressionType,
      this.dataView,
      this.numSamples,
      this.littleEndian,
    );
  }
}

/**
 *  Decompress the samples from the provided DataView and
 *  return an array of the decompressed values.
 *  Only 16 bit short, 32 bit int, 32 bit float and 64 bit double
 *  along with Steim1 and Steim2 are supported.
 *
 *  @param compressionType compression format as defined in SEED blockette 1000
 *  @param dataView input DataView to be decoded
 *  @param numSamples the number of samples that can be decoded from array
 *  <b>b</b>
 *  @param littleEndian if true, dataView is little-endian (intel byte order) <b>b</b>.
 *  @returns array of length <b>numSamples</b>.
 *  @throws CodecException fail to decompress.
 *  @throws UnsupportedCompressionType unsupported compression type
 */
export function decompress(
  compressionType: number,
  dataView: DataView,
  numSamples: number,
  littleEndian: boolean,
): Int32Array | Float32Array | Float64Array {
  // in case of record with no data points, ex detection blockette, which often have compression type
  // set to 0, which messes up the decompresser even though it doesn't matter since there is no data.
  if (numSamples === 0) {
    return new Int32Array(0);
  }

  let out;
  let offset = 0;
  let i;

  switch (compressionType) {
    case SHORT:
    case DWWSSN:
      // 16 bit values
      if (dataView.byteLength < 2 * numSamples) {
        throw new CodecException(
          "Not enough bytes for " +
            numSamples +
            " 16 bit data points, only " +
            dataView.byteLength +
            " bytes.",
        );
      }

      out = new Int32Array(numSamples);

      for (i = 0; i < numSamples; i++) {
        out[i] = dataView.getInt16(offset, littleEndian);
        offset += 2;
      }

      break;

    case INTEGER:
      // 32 bit integers
      if (dataView.byteLength < 4 * numSamples) {
        throw new CodecException(
          "Not enough bytes for " +
            numSamples +
            " 32 bit data points, only " +
            dataView.byteLength +
            " bytes.",
        );
      }

      out = new Int32Array(numSamples);

      for (i = 0; i < numSamples; i++) {
        out[i] = dataView.getInt32(offset, littleEndian);
        offset += 4;
      }

      break;

    case FLOAT:
      // 32 bit floats
      if (dataView.byteLength < 4 * numSamples) {
        throw new CodecException(
          "Not enough bytes for " +
            numSamples +
            " 32 bit data points, only " +
            dataView.byteLength +
            " bytes.",
        );
      }

      out = new Float32Array(numSamples);

      for (i = 0; i < numSamples; i++) {
        out[i] = dataView.getFloat32(offset, littleEndian);
        offset += 4;
      }

      break;

    case DOUBLE:
      // 64 bit doubles
      if (dataView.byteLength < 8 * numSamples) {
        throw new CodecException(
          "Not enough bytes for " +
            numSamples +
            " 64 bit data points, only " +
            dataView.byteLength +
            " bytes.",
        );
      }

      out = new Float64Array(numSamples);

      for (i = 0; i < numSamples; i++) {
        out[i] = dataView.getFloat64(offset, littleEndian);
        offset += 8;
      }

      break;

    case STEIM1:
      // steim 1
      out = decodeSteim1(dataView, numSamples, littleEndian, 0);
      break;

    case STEIM2:
      // steim 2
      out = decodeSteim2(dataView, numSamples, littleEndian, 0);
      break;

    default:
      // unknown format????
      throw new UnsupportedCompressionType(
        "Type " + compressionType + " is not supported at this time.",
      );
  }

  // end of switch ()
  return out;
}

/**
 *  Decode the indicated number of samples from the provided byte array and
 *  return an integer array of the decompressed values.  Being differencing
 *  compression, there may be an offset carried over from a previous data
 *  record.  This offset value can be placed in <b>bias</b>, otherwise leave
 *  the value as 0.
 *
 *  @param dataView input DataView to be decoded
 *  @param numSamples the number of samples that can be decoded from array
 *  <b>b</b>
 *  @param littleEndian if true, dataView is little-endian (intel byte order) <b>b</b>.
 *  @param bias the first difference value will be computed from this value.
 *  If set to 0, the method will attempt to use the X(0) constant instead.
 *  @returns int array of length <b>numSamples</b>.
 *  @throws CodecException - encoded data length is not multiple of 64
 *  bytes.
 */
export function decodeSteim1(
  dataView: DataView,
  numSamples: number,
  littleEndian: boolean,
  bias: number,
): Int32Array {
  // Decode Steim1 compression format from the provided byte array, which contains numSamples number
  // of samples.  littleEndian is set to true if the value words are little endian.  bias represents
  // a previous value which acts as a starting constant for continuing differences integration.  At the
  // very start, bias is set to 0.
  // Differences are integrated directly into the output array, frame by frame.
  if (dataView.byteLength % 64 !== 0) {
    throw new CodecException(
      "encoded data length is not multiple of 64 bytes (" +
        dataView.byteLength +
        ")",
    );
  }

  const samples = new Int32Array(numSamples);
  const numFrames = dataView.byteLength / 64;
  let current = 0;
  let start = 0;
  let lastValue = 0;
  let isFirstDiff = true;
  let diff;

  for (let i = 0; i < numFrames && current < numSamples; i++) {
    const frameOffset = i * 64;
    const nibbles = dataView.getInt32(frameOffset, littleEndian);
    let firstWord = 1; // word 0 is the nibbles

    if (i === 0) {
      // special case for first frame, X(0) is word 1, X(n) is word 2
      start = dataView.getInt32(frameOffset + 4, littleEndian);
      firstWord = 3;
    }

    for (let w = firstWord; w < 16 && current < numSamples; w++) {
      const wordOffset = frameOffset + w * 4;
      switch ((nibbles >> (30 - w * 2)) & 0x03) {
        case 0:
          // header info, no differences
          break;

        case 1:
          // 4 one byte differences
          for (let n = 0; n < 4 && current < numSamples; n++) {
            diff = dataView.getInt8(wordOffset + n);
            if (isFirstDiff) {
              lastValue = bias; // assign our X(-1)
              // if bias was zero, then we want the first sample to be X(0) constant
              if (bias === 0) lastValue = start - diff; // X(-1) = X(0) - d(0)
              isFirstDiff = false;
            }
            lastValue = (lastValue + diff) | 0; // X(n) = X(n-1) + d(n)
            samples[current++] = lastValue;
          }
          break;

        case 2:
          // 2 two byte differences
          for (let n = 0; n < 4 && current < numSamples; n += 2) {
            diff = dataView.getInt16(wordOffset + n, littleEndian);
            if (isFirstDiff) {
              lastValue = bias; // assign our X(-1)
              // if bias was zero, then we want the first sample to be X(0) constant
              if (bias === 0) lastValue = start - diff; // X(-1) = X(0) - d(0)
              isFirstDiff = false;
            }
            lastValue = (lastValue + diff) | 0; // X(n) = X(n-1) + d(n)
            samples[current++] = lastValue;
          }
          break;

        case 3:
          // 1 four byte difference
          diff = dataView.getInt32(wordOffset, littleEndian);
          if (isFirstDiff) {
            lastValue = bias; // assign our X(-1)
            // if bias was zero, then we want the first sample to be X(0) constant
            if (bias === 0) lastValue = start - diff; // X(-1) = X(0) - d(0)
            isFirstDiff = false;
          }
          lastValue = (lastValue + diff) | 0; // X(n) = X(n-1) + d(n)
          samples[current++] = lastValue;
          break;
      }
    }
  }

  // end for each frame...
  if (current !== numSamples) {
    throw new CodecException(
      "Number of samples decompressed doesn't match number in header: " +
        current +
        " !== " +
        numSamples,
    );
  }

  // ignore last sample check???
  //if (end !== samples[numSamples-1]) {
  //    throw new SteimException("Last sample decompressed doesn't match value x(n) value in Steim1 record: "+samples[numSamples-1]+" !== "+end);
  //}
  return samples;
}

/**
 *  Decode the indicated number of samples from the provided byte array and
 *  return an integer array of the decompressed values.  Being differencing
 *  compression, there may be an offset carried over from a previous data
 *  record.  This offset value can be placed in <b>bias</b>, otherwise leave
 *  the value as 0.
 *
 *  @param dataView input byte array to be decoded
 *  @param numSamples the number of samples that can be decoded from array
 *  @param swapBytes if true, swap reverse the endian-ness of the elements of
 *  dataview
 *  @param bias the first difference value will be computed from this value.
 *  If set to 0, the method will attempt to use the X(0) constant instead.
 *  @returns int array of length <b>numSamples</b>.
 *  @throws SteimException - encoded data length is not multiple of 64
 *  bytes.
 */
export function decodeSteim2(
  dataView: DataView,
  numSamples: number,
  swapBytes: boolean,
  bias: number,
): Int32Array {
  // Differences are integrated directly into the output array, frame by frame.
  if (dataView.byteLength % 64 !== 0) {
    throw new CodecException(
      "encoded data length is not multiple of 64 bytes (" +
        dataView.byteLength +
        ")",
    );
  }

  const samples = new Int32Array(numSamples);
  const numFrames = dataView.byteLength / 64;
  let current = 0;
  let start = 0;
  let lastValue = 0;
  let isFirstDiff = true;
  let diff;
  let tempInt;
  let dnib;
  let diffCount; // number of differences
  let bitSize; // bit size
  let headerSize; // number of header/unused bits at top

  for (let i = 0; i < numFrames && current < numSamples; i++) {
    const frameOffset = i * 64;
    const nibbles = dataView.getUint32(frameOffset, swapBytes);
    let firstWord = 1; // word 0 is the nibbles

    if (i === 0) {
      // special case for first frame, X(0) is word 1, X(n) is word 2
      start = dataView.getInt32(frameOffset + 4, swapBytes);
      firstWord = 3;
    }

    for (let w = firstWord; w < 16 && current < numSamples; w++) {
      const wordOffset = frameOffset + w * 4;
      const currNibble = (nibbles >> (30 - w * 2)) & 0x03;

      if (currNibble === 0) {
        // header info, no differences
        continue;
      }

      if (currNibble === 1) {
        // 4 one byte differences
        for (let n = 0; n < 4 && current < numSamples; n++) {
          diff = dataView.getInt8(wordOffset + n);
          if (isFirstDiff) {
            lastValue = bias; // assign our X(-1)
            // if bias was zero, then we want the first sample to be X(0) constant
            if (bias === 0) lastValue = start - diff; // X(-1) = X(0) - d(0)
            isFirstDiff = false;
          }
          lastValue = (lastValue + diff) | 0; // X(n) = X(n-1) + d(n)
          samples[current++] = lastValue;
        }
        continue;
      }

      tempInt = dataView.getUint32(wordOffset, swapBytes);
      dnib = (tempInt >> 30) & 0x03;
      headerSize = 2;

      if (currNibble === 2) {
        switch (dnib) {
          case 1:
            // 2,1 means 1 thirty bit difference
            diffCount = 1;
            bitSize = 30;
            break;

          case 2:
            // 2,2 means 2 fifteen bit differences
            diffCount = 2;
            bitSize = 15;
            break;

          case 3:
            // 2,3 means 3 ten bit differences
            diffCount = 3;
            bitSize = 10;
            break;

          default:
            throw new CodecException(
              `Unknown case currNibble=${currNibble} dnib=${dnib} for chunk ${w} offset ${frameOffset}, nibbles: ${nibbles}`,
            );
        }
      } else {
        switch (dnib) {
          case 0:
            // 3,0 means 5 six bit differences
            diffCount = 5;
            bitSize = 6;
            break;

          case 1:
            // 3,1 means 6 five bit differences
            diffCount = 6;
            bitSize = 5;
            break;

          case 2:
            // 3,2 means 7 four bit differences, with 2 unused bits
            headerSize = 4;
            diffCount = 7;
            bitSize = 4;
            break;

          default:
            throw new CodecException(
              `Unknown case currNibble=${currNibble} dnib=${dnib} for chunk ${w} offset ${frameOffset}, nibbles: ${nibbles}`,
            );
        }
      }

      for (let d = 0; d < diffCount && current < numSamples; d++) {
        // shift left to drop higher bits, then arithmetic shift right to sign extend
        diff = (tempInt << (headerSize + d * bitSize)) >> (32 - bitSize);
        if (isFirstDiff) {
          lastValue = bias; // assign our X(-1)
          // if bias was zero, then we want the first sample to be X(0) constant
          if (bias === 0) lastValue = start - diff; // X(-1) = X(0) - d(0)
          isFirstDiff = false;
        }
        lastValue = (lastValue + diff) | 0; // X(n) = X(n-1) + d(n)
        samples[current++] = lastValue;
      }
    }
  }

  // end for each frame...
  if (current !== numSamples) {
    throw new CodecException(
      "Number of samples decompressed doesn't match number in header: " +
        current +
        " !== " +
        numSamples,
    );
  }

  // ignore last sample check???
  //if (end !== samples[numSamples-1]) {
  //    throw new SteimException("Last sample decompressed doesn't match value x(n) value in Steim2 record: "+samples[numSamples-1]+" !== "+end);
  //}
  return samples;
}
