import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiBaseUrl } from './api.config';

export interface HealthResult {
  status: string;
  correlationId: string | null;
}

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);

  check(): Observable<HealthResult> {
    return this.http
      .get(`${apiBaseUrl}/health`, { observe: 'response', responseType: 'text' })
      .pipe(
        map((response) => ({
          status: (response.body ?? '').trim(),
          correlationId: response.headers.get('X-Correlation-Id'),
        })),
      );
  }
}
