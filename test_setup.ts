
import {vi, expect } from 'vitest';
// when upgrade to vitest@5
//import matchers from 'jest-extended/vitest.js';
import * as matchers from 'jest-extended';
expect.extend(matchers);

import ResizeObserver from 'resize-observer-polyfill';

vi.stubGlobal('ResizeObserver', ResizeObserver)
