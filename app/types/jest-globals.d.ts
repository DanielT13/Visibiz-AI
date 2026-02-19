// Offline fallback typings for Jest globals.
// This keeps TypeScript usable when @types/jest is unavailable locally.

declare namespace jest {
  interface Mock<T = any, Args extends any[] = any[]> {
    (...args: Args): T;
    mockReturnValue(value: T): this;
    mockResolvedValue(value: any): this;
    mockRejectedValue(value: any): this;
    mockImplementation(fn: (...args: Args) => T): this;
    mockReturnThis(): this;
    mockClear(): this;
    mockReset(): this;
    mockRestore(): this;
  }

  function fn<T = any, Args extends any[] = any[]>(
    implementation?: (...args: Args) => T
  ): Mock<T, Args>;

  function mock(
    moduleName: string,
    factory?: (...args: any[]) => any,
    options?: unknown
  ): void;

  function clearAllMocks(): void;
  function resetAllMocks(): void;
  function restoreAllMocks(): void;
  function isMockFunction(value: unknown): value is Mock;
}

interface JestGlobal {
  fn: typeof jest.fn;
  mock: typeof jest.mock;
  clearAllMocks: typeof jest.clearAllMocks;
  resetAllMocks: typeof jest.resetAllMocks;
  restoreAllMocks: typeof jest.restoreAllMocks;
  isMockFunction: typeof jest.isMockFunction;
}

declare const jest: JestGlobal;

type JestCallback = (...args: any[]) => any;

declare function describe(name: string, fn: JestCallback): void;
declare namespace describe {
  function only(name: string, fn: JestCallback): void;
  function skip(name: string, fn: JestCallback): void;
}

declare function it(name: string, fn: JestCallback, timeout?: number): void;
declare namespace it {
  function only(name: string, fn: JestCallback, timeout?: number): void;
  function skip(name: string, fn: JestCallback, timeout?: number): void;
}

declare const test: typeof it;
declare namespace test {
  function only(name: string, fn: JestCallback, timeout?: number): void;
  function skip(name: string, fn: JestCallback, timeout?: number): void;
}

declare function beforeEach(fn: JestCallback, timeout?: number): void;
declare function afterEach(fn: JestCallback, timeout?: number): void;
declare function beforeAll(fn: JestCallback, timeout?: number): void;
declare function afterAll(fn: JestCallback, timeout?: number): void;

interface ExpectStatic {
  (actual: any): any;
  objectContaining(expected: any): any;
  stringContaining(expected: string): any;
  any(expected: any): any;
}

declare const expect: ExpectStatic;

declare module 'jest' {
  interface Config {
    [key: string]: unknown;
  }
}
