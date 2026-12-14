# API Versioning Strategy

1. **Current Baseline:** Unversioned `/api/...` prefix matching `monthly_Expo/src/lib/api/*.ts` for v1.0 release.
2. **Breaking Change Rule:** Additive optional JSON fields are non-breaking; removing fields, renaming enums, or changing calculation semantics requires `/api/v2/...` parallel endpoints with a minimum 90-day deprecation window communicated via `Deprecation` and `Sunset` HTTP headers.
3. **Contract Governance:** Any new endpoint or payload change must update [OpenAPI-Specification.yaml](./OpenAPI-Specification.yaml) and [05-api-contract.md](../02-Engineering-Specification-Pack/05-api-contract.md) under the Spec-Gate rule before coding.
