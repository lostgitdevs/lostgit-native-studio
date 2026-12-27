import type { GeneratedFile } from "@/features/codegen/core/types";
import { containsConfidentialSecret } from "@/features/integrations/security/redaction";
import type { ApplicationIntegrations } from "@/features/integrations/types";
import { escapeKotlinString, toCamelCase, toPascalCase } from "@/features/codegen/shared/safety";

function ktTypeForColumn(type: string): string {
  switch (type) {
    case "number":
      return "Double";
    case "boolean":
      return "Boolean";
    case "jsonb":
      return "Map<String, String>";
    default:
      return "String";
  }
}

export function generateAndroidBackendFiles(
  integrations: ApplicationIntegrations | undefined,
  pkg: string,
  pkgPath: string,
): GeneratedFile[] {
  if (!integrations) return [];
  const hasAnything =
    integrations.dataSources.length > 0 ||
    integrations.tables.length > 0 ||
    integrations.queries.length > 0 ||
    integrations.restOperations.length > 0 ||
    integrations.graphqlOperations.length > 0 ||
    Boolean(integrations.authConfig?.enabled);

  if (!hasAnything) return [];

  const base = `android/app/src/main/java/${pkgPath}`;
  const files: GeneratedFile[] = [];
  const push = (path: string, content: string) =>
    files.push({
      path,
      language: "kotlin",
      platform: "android",
      content,
      generatedBy: "LostGit AndroidBackendGenerator (Phase 08)",
    });

  // 1. Public Endpoint Config (confidential secret keys strictly excluded)
  const primaryDs = integrations.dataSources[0];
  const activeEnv = primaryDs ? primaryDs.environments[primaryDs.activeEnvironment] : undefined;
  const safeBaseUrl = activeEnv?.baseUrl?.startsWith("fixture://")
    ? "https://api.example.com"
    : activeEnv?.baseUrl || "https://api.example.com";
  const safePubKey =
    activeEnv?.publishableKey && !containsConfidentialSecret(activeEnv.publishableKey)
      ? activeEnv.publishableKey
      : "";

  push(
    `${base}/data/network/BackendConfig.kt`,
    `package ${pkg}.data.network

/**
 * Customer application backend endpoints (${primaryDs?.activeEnvironment ?? "development"}).
 * Confidential service-role keys are NEVER embedded in native client binaries.
 */
object BackendConfig {
    const val BASE_URL: String = "${escapeKotlinString(safeBaseUrl)}"
    const val PUBLIC_CLIENT_KEY: String = "${escapeKotlinString(safePubKey)}"
    const val ENVIRONMENT: String = "${escapeKotlinString(primaryDs?.activeEnvironment ?? "development")}"
}
`,
  );

  // 2. Coroutines ApiClient + NetworkResult sealed hierarchy
  push(
    `${base}/data/network/ApiClient.kt`,
    `package ${pkg}.data.network

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

sealed class NetworkResult<out T> {
    data object Loading : NetworkResult<Nothing>()
    data class Success<T>(val data: T, val statusCode: Int = 200) : NetworkResult<T>()
    data class Error(val code: String, val message: String, val statusCode: Int? = null) : NetworkResult<Nothing>()
}

class ApiClient(
    private val baseUrl: String = BackendConfig.BASE_URL,
    private val publicKey: String = BackendConfig.PUBLIC_CLIENT_KEY,
) {
    suspend fun requestJson(
        path: String,
        method: String = "GET",
        bodyJson: String? = null,
        bearerToken: String? = null,
        headers: Map<String, String> = emptyMap(),
    ): NetworkResult<String> = withContext(Dispatchers.IO) {
        val target = if (path.startsWith("http")) path else "\${baseUrl.trimEnd('/')}/\${path.trimStart('/')}"
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(target).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 10_000
                readTimeout = 10_000
                setRequestProperty("Accept", "application/json")
                if (publicKey.isNotEmpty()) {
                    setRequestProperty("apikey", publicKey)
                }
                if (!bearerToken.isNullOrEmpty()) {
                    setRequestProperty("Authorization", "Bearer $bearerToken")
                }
                headers.forEach { (k, v) -> setRequestProperty(k, v) }
                if (bodyJson != null && method != "GET") {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    outputStream.use { it.write(bodyJson.toByteArray(Charsets.UTF_8)) }
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val payload = stream?.use { BufferedReader(InputStreamReader(it)).readText() } ?: ""
            if (code in 200..299) {
                NetworkResult.Success(payload, code)
            } else {
                NetworkResult.Error(
                    code = if (code == 401) "UNAUTHORIZED" else "HTTP_$code",
                    message = "Request failed with HTTP $code",
                    statusCode = code,
                )
            }
        } catch (ex: Exception) {
            NetworkResult.Error("NETWORK_ERROR", ex.message ?: "Network request failed")
        } finally {
            conn?.disconnect()
        }
    }
}
`,
  );

  // 3. Data Models per Customer Table
  for (const tbl of integrations.tables) {
    const cls = `${toPascalCase(tbl.name, "Record")}Model`;
    const props = tbl.columns
      .map((col) => {
        const propName = toCamelCase(col.name, "field");
        const ktType = ktTypeForColumn(col.type);
        const def = ktType === "Double" ? "0.0" : ktType === "Boolean" ? "false" : ktType === "Map<String, String>" ? "emptyMap()" : '""';
        return `    val ${propName}: ${ktType}${col.nullable ? "?" : ""} = ${col.nullable ? "null" : def}`;
      })
      .join(",\n");

    push(
      `${base}/data/models/${cls}.kt`,
      `package ${pkg}.data.models

data class ${cls}(
${props}
)
`,
    );
  }

  // 4. Repository class for Queries, Mutations, REST, GraphQL
  const queryMethods = integrations.queries
    .map((q) => {
      const fnName = toCamelCase(q.name, "fetchRecords");
      const filterParams = q.filters
        .filter((f) => f.valueSource === "variable" || f.valueSource === "input")
        .map((f) => `${toCamelCase(f.value || f.field, "param")}: String = ""`)
        .join(", ");
      return `    suspend fun ${fnName}(${filterParams}): NetworkResult<String> {
        val selectCols = "${escapeKotlinString(q.columns.join(",") || "*")}"
        return client.requestJson("/rest/v1/${escapeKotlinString(q.table)}?select=$selectCols")
    }`;
    })
    .join("\n\n");

  const restMethods = integrations.restOperations
    .map((op) => {
      const fnName = toCamelCase(op.name, "callApi");
      return `    suspend fun ${fnName}(bodyJson: String? = null): NetworkResult<String> {
        return client.requestJson(path = "${escapeKotlinString(op.path)}", method = "${op.method}", bodyJson = bodyJson)
    }`;
    })
    .join("\n\n");

  push(
    `${base}/data/repository/AppDataRepository.kt`,
    `package ${pkg}.data.repository

import ${pkg}.data.network.ApiClient
import ${pkg}.data.network.NetworkResult

class AppDataRepository(
    private val client: ApiClient = ApiClient(),
) {
${queryMethods || "    // Visual queries added in LostGit Studio appear here as suspend functions."}

${restMethods}
}
`,
  );

  // 5. Customer Auth Repository
  if (integrations.authConfig?.enabled) {
    push(
      `${base}/auth/AuthRepository.kt`,
      `package ${pkg}.auth

import ${pkg}.data.network.ApiClient
import ${pkg}.data.network.NetworkResult
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class CustomerUser(val id: String, val email: String)

class AuthRepository(
    private val client: ApiClient = ApiClient(),
) {
    private val _currentUser = MutableStateFlow<CustomerUser?>(null)
    val currentUser: StateFlow<CustomerUser?> = _currentUser.asStateFlow()

    suspend fun signIn(email: String, password: String): NetworkResult<String> {
        val body = """{"email":"\${email.replace("\\"", "")}","password":"\${password.replace("\\"", "")}"}"""
        val res = client.requestJson(path = "/auth/v1/token?grant_type=password", method = "POST", bodyJson = body)
        if (res is NetworkResult.Success) {
            _currentUser.value = CustomerUser(id = "authenticated", email = email)
        }
        return res
    }

    fun signOut() {
        _currentUser.value = null
    }
}
`,
    );
  }

  return files;
}
