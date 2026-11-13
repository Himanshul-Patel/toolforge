export interface HealthResponse {
      status: string;
    }

    // If VITE_API_BASE_URL is set (e.g. in prod), use it.
    // If empty (in dev), it defaults to relative path '' and hits Vite proxy!
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

    export async function fetchHealth(): Promise<HealthResponse> {
      const response = await fetch(`${API_BASE_URL}/api/v1/health`);

      if (!response.ok) {
        throw new Error(`Health check failed with status: ${response.status}`);
      }

      return response.json();
    }
