import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith } from 'rxjs';

import { HealthResult, HealthService } from './core/health.service';

type ApiState =
  | { kind: 'loading' }
  | { kind: 'ok'; result: HealthResult }
  | { kind: 'error' };

@Component({
  selector: 'app-home',
  template: `
    <main>
      <h1>Commerce Storefront</h1>
      <p data-testid="api-status" role="status" aria-live="polite">
        @switch (state().kind) {
          @case ('ok') {
            API: {{ okStatus() }}
          }
          @case ('error') {
            API: Unavailable
          }
          @default {
            API: Checking…
          }
        }
      </p>
      @if (correlationId(); as id) {
        <p class="meta" data-testid="correlation-id">Correlation id: {{ id }}</p>
      }
    </main>
  `,
  styles: `
    main {
      font-family: system-ui, sans-serif;
      max-width: 40rem;
      margin: 2rem auto;
      padding: 0 1rem;
    }
    .meta {
      color: #444;
      font-size: 0.875rem;
    }
  `,
})
export class Home {
  private readonly health = inject(HealthService);

  protected readonly state = toSignal(
    this.health.check().pipe(
      map((result): ApiState => ({ kind: 'ok', result })),
      catchError(() => of<ApiState>({ kind: 'error' })),
      startWith<ApiState>({ kind: 'loading' }),
    ),
    { requireSync: true },
  );

  protected okStatus(): string {
    const s = this.state();
    return s.kind === 'ok' ? s.result.status || 'Healthy' : '';
  }

  protected correlationId(): string | null {
    const s = this.state();
    return s.kind === 'ok' ? s.result.correlationId : null;
  }
}
