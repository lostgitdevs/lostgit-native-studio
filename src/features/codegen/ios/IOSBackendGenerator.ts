import type { GeneratedFile } from "@/features/codegen/core/types";
import { containsConfidentialSecret } from "@/features/integrations/security/redaction";
import type { ApplicationIntegrations } from "@/features/integrations/types";
import { escapeSwiftString, toCamelCase, toPascalCase } from "@/features/codegen/shared/safety";

function swiftTypeForColumn(type: string): string {
  switch (type) {
    case "number":
      return "Double";
    case "boolean":
      return "Bool";
    case "jsonb":
      return "[String: String]";
    default:
      return "String";
  }
}

export function generateIOSBackendFiles(
  integrations: ApplicationIntegrations | undefined,
  srcRoot: string,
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

  const files: GeneratedFile[] = [];
  const push = (path: string, content: string) =>
    files.push({
      path,
      language: "swift",
      platform: "ios",
      content,
      generatedBy: "LostGit IOSBackendGenerator (Phase 08)",
    });

  const primaryDs = integrations.dataSources[0];
  const activeEnv = primaryDs ? primaryDs.environments[primaryDs.activeEnvironment] : undefined;
  const safeBaseUrl = activeEnv?.baseUrl?.startsWith("fixture://")
    ? "https://api.example.com"
    : activeEnv?.baseUrl || "https://api.example.com";
  const safePubKey =
    activeEnv?.publishableKey && !containsConfidentialSecret(activeEnv.publishableKey)
      ? activeEnv.publishableKey
      : "";

  // 1. Backend Configuration (Public endpoints only; confidential secrets strictly excluded)
  push(
    `${srcRoot}/Networking/BackendConfig.swift`,
    `import Foundation

/// Customer application backend endpoints (${primaryDs?.activeEnvironment ?? "development"}).
/// Confidential service-role keys are NEVER embedded in iOS client binaries.
enum BackendConfig {
    static let baseURL = "${escapeSwiftString(safeBaseUrl)}"
    static let publicClientKey = "${escapeSwiftString(safePubKey)}"
    static let environment = "${escapeSwiftString(primaryDs?.activeEnvironment ?? "development")}"
}
`,
  );

  // 2. Async/Await URLSession APIClient
  push(
    `${srcRoot}/Networking/APIClient.swift`,
    `import Foundation

enum BackendLoadState<T> {
    case idle
    case loading
    case loaded(T)
    case empty
    case failed(String)
}

enum APIClientError: Error, LocalizedError {
    case invalidURL
    case httpError(Int)
    case unauthorized

    var errorDescription: String? {
        switch self {
        case .invalidURL: return "Invalid backend URL configuration."
        case .httpError(let code): return "Backend returned HTTP \\(code)."
        case .unauthorized: return "Authentication required."
        }
    }
}

final class APIClient: @unchecked Sendable {
    static let shared = APIClient()

    func requestData(
        path: String,
        method: String = "GET",
        body: Data? = nil,
        bearerToken: String? = nil
    ) async throws -> Data {
        let raw = path.hasPrefix("http") ? path : "\\(BackendConfig.baseURL.trimmingCharacters(in: CharacterSet(charactersIn: "/")))/\\(path.trimmingCharacters(in: CharacterSet(charactersIn: "/")))"
        guard let url = URL(string: raw) else {
            throw APIClientError.invalidURL
        }
        var req = URLRequest(url: url, timeoutInterval: 10)
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if !BackendConfig.publicClientKey.isEmpty {
            req.setValue(BackendConfig.publicClientKey, forHTTPHeaderField: "apikey")
        }
        if let token = bearerToken, !token.isEmpty {
            req.setValue("Bearer \\(token)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            req.httpBody = body
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }

        let (data, response) = try await URLSession.shared.data(for: req)
        if let http = response as? HTTPURLResponse {
            if http.statusCode == 401 { throw APIClientError.unauthorized }
            guard (200...299).contains(http.statusCode) else {
                throw APIClientError.httpError(http.statusCode)
            }
        }
        return data
    }
}
`,
  );

  // 3. Codable Models for Customer Tables
  for (const tbl of integrations.tables) {
    const structName = `${toPascalCase(tbl.name, "Record")}Model`;
    const props = tbl.columns
      .map((col) => {
        const propName = toCamelCase(col.name, "field");
        const swiftType = swiftTypeForColumn(col.type);
        return `    let ${propName}: ${swiftType}${col.nullable ? "?" : ""}`;
      })
      .join("\n");

    push(
      `${srcRoot}/Data/Models/${structName}.swift`,
      `import Foundation

struct ${structName}: Codable, Identifiable, Sendable {
${props}
}
`,
    );
  }

  // 4. Repository Service
  const queryFuncs = integrations.queries
    .map((q) => {
      const fnName = toCamelCase(q.name, "fetchRecords");
      return `    func ${fnName}() async throws -> Data {
        try await client.requestData(path: "/rest/v1/${escapeSwiftString(q.table)}?select=${escapeSwiftString(q.columns.join(",") || "*")}")
    }`;
    })
    .join("\n\n");

  const restFuncs = integrations.restOperations
    .map((op) => {
      const fnName = toCamelCase(op.name, "callApi");
      return `    func ${fnName}(body: Data? = nil) async throws -> Data {
        try await client.requestData(path: "${escapeSwiftString(op.path)}", method: "${op.method}", body: body)
    }`;
    })
    .join("\n\n");

  push(
    `${srcRoot}/Data/Repositories/AppDataRepository.swift`,
    `import Foundation

@MainActor
final class AppDataRepository: ObservableObject {
    private let client: APIClient

    init(client: APIClient = .shared) {
        self.client = client
    }

${queryFuncs || "    // Visual queries configured in LostGit Studio appear here."}

${restFuncs}
}
`,
  );

  // 5. Customer AuthService
  if (integrations.authConfig?.enabled) {
    push(
      `${srcRoot}/Authentication/AuthService.swift`,
      `import Foundation

struct CustomerUser: Identifiable, Sendable {
    let id: String
    let email: String
}

@MainActor
final class AuthService: ObservableObject {
    @Published var currentUser: CustomerUser?
    @Published var authError: String?

    func signIn(email: String, password: String) async {
        do {
            let payload = try JSONEncoder().encode(["email": email, "password": password])
            _ = try await APIClient.shared.requestData(
                path: "/auth/v1/token?grant_type=password",
                method: "POST",
                body: payload
            )
            currentUser = CustomerUser(id: "authenticated", email: email)
            authError = nil
        } catch {
            authError = error.localizedDescription
        }
    }

    func signOut() {
        currentUser = nil
    }
}
`,
    );
  }

  return files;
}
