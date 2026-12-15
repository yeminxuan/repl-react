import logger from "../utils/logger";
// 默认导出的 init 为异步编译（WebAssembly.compile），不受主线程同步编译 8MB 限制；
// initSync 在主线程同步实例化，wasm 体积超过 8MB 时浏览器直接抛 RangeError
import swcWasmInit, { transformSync, parseSync } from "@swc/wasm-web";
import type { Options } from "@swc/wasm-web";
import wasmUrl from "@swc/wasm-web/wasm_bg.wasm?url&no-inline";
const SWC_COMPILER_CONFIG: Options = {
  jsc: {
    parser: {
      syntax: "typescript",
      tsx: true,
    },
    target: "es2016",
    loose: false,
    minify: {
      compress: false,
      mangle: false,
    },
  },
  module: {
    type: "es6",
  },
  minify: false,
  isModule: true,
};

const SWC_PREVIEW_CONFIG: Options = {
  jsc: {
    parser: {
      syntax: "ecmascript",
      jsx: true,
    },
    target: "es5",
    loose: false,
    minify: {
      compress: {
        arguments: false,
        arrows: true,
        booleans: true,
        booleans_as_integers: false,
        collapse_vars: true,
        comparisons: true,
        computed_props: true,
        conditionals: true,
        dead_code: true,
        directives: true,
        drop_console: false,
        drop_debugger: true,
        evaluate: true,
        expression: false,
        hoist_funs: false,
        hoist_props: true,
        hoist_vars: false,
        if_return: true,
        join_vars: true,
        keep_classnames: false,
        keep_fargs: true,
        keep_fnames: false,
        keep_infinity: false,
        loops: true,
        negate_iife: true,
        properties: true,
        reduce_funcs: false,
        reduce_vars: false,
        side_effects: true,
        switches: true,
        typeofs: true,
        unsafe: false,
        unsafe_arrows: false,
        unsafe_comps: false,
        unsafe_math: false,
        unsafe_symbols: false,
        unsafe_methods: false,
        unsafe_proto: false,
        unsafe_regexp: false,
        unsafe_undefined: false,
        unused: true,
      },
      mangle: {
        toplevel: false,
        keep_classnames: false,
        keep_fnames: false,
        keep_private_props: false,
        ie8: false,
        safari10: false,
      },
    },
  },
  module: {
    type: "es6",
  },
  minify: true,
  isModule: true,
};

let swcInstance: any = null;
let initPromise: Promise<void>;

export interface OutputCode {
  transformedCode: string;
  compiledCode: string;
  ast: string;
}

export async function initSwcModule() {
  if (!initPromise) {
    initPromise = (async () => {
      const wasmBytes = await (await fetch(wasmUrl)).arrayBuffer()
      swcInstance = await swcWasmInit({ module_or_path: wasmBytes })
    })();
  }
  await initPromise;
  return swcInstance;
}

export async function transformCode(code: string): Promise<OutputCode> {
  try {
    const instance = await initSwcModule();
    if (!instance) {
      throw new Error("SWC instance not initialized");
    }
    
    const transformedCode = transformSync(code, SWC_PREVIEW_CONFIG).code;
    const compiledCode = transformSync(code, SWC_COMPILER_CONFIG).code;
    const ast =  JSON.stringify(await parse(code), null, 2)
    
    return {
      transformedCode,
      compiledCode,
      ast,
    };
  } catch (error) {
    logger.error("Transform error:", error);
    throw error;
  }
}

export async function parse(code: string) {
  try {
    const instance = await initSwcModule();
    if (!instance) {
      throw new Error("SWC instance not initialized");
    }
    const AST = parseSync(code, {
      syntax: 'typescript',
      tsx: true,
      target: 'es2022',
    })
    return AST;
  } catch (error) {
    logger.error("Parse error:", error);
    throw error;
  }
}