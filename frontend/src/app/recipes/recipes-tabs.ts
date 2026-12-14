import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';

/** Pestañas de la sección: Mis recetas (con el buscador, que se abre con su lupa) y el menú semanal. */
@Component({
  selector: 'app-recipes-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="tabs" aria-label="Recetas">
      <a routerLink="/recetas" [class.active]="inMine()" [attr.aria-current]="inMine() ? 'page' : null">Mis recetas</a>
      <a routerLink="/recetas/menu" routerLinkActive="active" ariaCurrentWhenActive="page">Menú semanal</a>
    </nav>
  `,
})
export class RecipesTabs {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );
  /** El buscador es parte de Mis recetas: la pestaña sigue marcada en él. */
  protected inMine(): boolean {
    const path = this.url().split(/[?#]/)[0];
    return path === '/recetas' || path === '/recetas/buscar';
  }
}
