import fs from "node:fs"
import path from "node:path"
import { type Plugin, mergeConfig } from "vite"
import baseConfig from "./vite.preview.config"
import dts from 'vite-plugin-dts'
/**
 * Patch generated entries and import their corresponding CSS files.
 */
const patchCssFiles: Plugin = {
  name: "patch-css",
  apply: "build",
  writeBundle() {
    //  inject css imports to the files
    const outDir = path.resolve("dist")
    const cssEntries: Record<string, string[]> = {
      "repl-react": ["repl-react", "codemirror-editor"],
      "codemirror-editor": ["codemirror-editor"],
    }
    Object.entries(cssEntries).forEach(([file, cssFiles]) => {
      const filePath = path.resolve(outDir, `${file}.js`)
      const content = fs.readFileSync(filePath, "utf-8")
      const cssImports = cssFiles.map((css) => `import './${css}.css'`).join("\n")
      fs.writeFileSync(filePath, `${cssImports}\n${content}`)
    })
  },
}
/**
 * lib 模式下 vite 的 shouldInline 对所有资产直接返回 true，
 * 会把 @swc/wasm-web 包装器里 new URL('wasm_bg.wasm', import.meta.url) 引用的
 * ~17MB wasm 内联成 base data64 URL，导致产物暴涨。
 * 在表达式内插入 @vite-ignore 使 assetImportMetaUrlPlugin 不再匹配该表达式，
 * 运行时保持相对 bundle 解析，直接加载 dist 中的 wasm_bg.wasm 文件。
 */
const stripSwcInlineWasm: Plugin = {
  name: "strip-swc-inline-wasm",
  apply: "build",
  transform(code, id) {
    if (id.includes("@swc/wasm-web") && id.endsWith("wasm.js")) {
      const target = "new URL('wasm_bg.wasm', import.meta.url)";
      if (code.includes(target)) {
        return code.replace(
          target,
          "new URL(/* @vite-ignore */ 'wasm_bg.wasm', import.meta.url)"
        );
      }
    }
  },
}

export default mergeConfig(baseConfig, {
  plugins: [
    dts({
      rollupTypes: true,
    }),
    stripSwcInlineWasm,
    patchCssFiles
  ],
  optimizeDeps: {
    include: [
      'typescript'
    ],
    exclude: [
      '@swc/wasm-web'
    ]
  },
  base: './',
  build: {
    outDir: 'dist',
    target: "esnext",
    minify: false,
    lib: {
      entry: {
        "repl-react": "./src/index.ts",
        "codemirror-editor": "./src/components/Editor/CodeMirror/index.ts",
      },
      formats: ["es"],
      fileName: () => "[name].js",
    },
    cssCodeSplit: true,
    rollupOptions: {
      external: ["react", "react-dom"],
      output: {
        chunkFileNames: "chunks/[name]-[hash].js",
        manualChunks(id:string) {
          // id 中包含 codemirror-editor 的 style.css
          if (id.includes('CodeMirror') && id.endsWith('.css')) {
            return "codemirror-editor.css";  // 不打公共 chunk，独立输出
          }
        },
      },
    },
  },
})
