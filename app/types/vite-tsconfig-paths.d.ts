declare module "vite-tsconfig-paths" {
  import type { Plugin } from "vite"
  export default function tsconfigPaths(options?: {
    root?: string
    projects?: string[]
    ignoreConfigErrors?: boolean
  }): Plugin
}
