import { GoogleAuth } from 'google-auth-library';
import fetch from 'node-fetch';

export class VertexRagClient {
  private auth: GoogleAuth;
  private projectId: string;
  private location: string;

  constructor() {
    this.projectId = process.env.PROJECT_ID || '';
    this.location = process.env.LOCATION || 'us-central1';
    // Initialize auth. It will look for GOOGLE_APPLICATION_CREDENTIALS 
    // or use Application Default Credentials (ADC)
    this.auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });
  }

  private async getAccessToken(): Promise<string> {
    const client = await this.auth.getClient();
    const tokenResponse = await client.getAccessToken();
    if (!tokenResponse.token) {
      throw new Error('Failed to get access token');
    }
    return tokenResponse.token;
  }

  private getBaseUrl(): string {
    return `https://${this.location}-aiplatform.googleapis.com/v1/projects/${this.projectId}/locations/${this.location}`;
  }

  async request(path: string, method: string = 'GET', body?: any) {
    if (!this.projectId) {
      throw new Error('PROJECT_ID is not set in settings/environment');
    }

    const token = await this.getAccessToken();
    const url = `${this.getBaseUrl()}${path}`;

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json; charset=utf-8'
    };

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Request failed: ${response.status} ${response.statusText} - ${errorText}`);
    }

    if (response.status === 204) {
      return null; // No content
    }

    return response.json();
  }
}
