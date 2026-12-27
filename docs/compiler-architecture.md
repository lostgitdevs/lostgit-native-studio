# Compiler Architecture — LostGit Native Studio

`AppSchema v1` -> `validateAppSchema()` -> `IRBuilder.buildApplicationIR(app, target, options)` (resolves `shared` + target `android`/`ios` overrides cleanly + builds tree hierarchy + validates routes/dimensions/compatibility) -> Target Emitters (`generateAndroidProject` / `generateIOSProject`) -> `CodeWriter` line-accurate `GeneratedSourceLocation[]` source maps -> `buildNativeExportArchive()` (ZIP + `generation-manifest.json` + docs).

The compiler never calls external AI APIs during code generation and never mutates the input `AppSchema`.
