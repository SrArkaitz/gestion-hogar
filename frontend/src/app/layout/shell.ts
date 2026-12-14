import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ModuleKey, moduleForPath } from '@hogar/shared';
import { NotificationsService } from '../core/notifications.service';
import { SessionService } from '../core/session.service';
import { HouseholdSwitcher } from './household-switcher';
import { NotificationsBell } from './notifications-bell';
import { Avatar } from '../core/avatar';
import { Festive } from '../core/festive';
import { FestiveService } from '../core/festive.service';
import { initials } from '../tasks/people';

interface NavItem {
  path: string;
  /** Secciones que la casa puede ocultar y que van dentro. */
  modules: ModuleKey[];
  label: string;
  /** Trazado SVG del icono (24×24, solo contorno). */
  icon: string;
}

/** Estructura de la app con sesión: navegación y página actual. */
@Component({
  selector: 'app-shell',
  imports: [Avatar, Festive, RouterOutlet, RouterLink, RouterLinkActive, HouseholdSwitcher, NotificationsBell],
  templateUrl: './shell.html',
})
export class Shell {
  protected readonly session = inject(SessionService);
  /** Globos en tu foto el día de tu cumpleaños. */
  protected readonly festive = inject(FestiveService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationsService);
  protected readonly initials = initials;

  /** Icono de Casa (los ajustes): va junto a la campanita en el móvil y junto a tu nombre en el PC. */
  protected readonly houseIcon = 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z';

  /** Secciones de la app; solo salen las que usa la casa activa. */
  private readonly modules: NavItem[] = [
    // Tareas lleva dentro las Notas y las Ideas: sale si la casa usa cualquiera de las tres.
    { path: '/tareas', modules: ['tareas', 'notas', 'ideas'], label: 'Tareas', icon: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9' },
    { path: '/calendario', modules: ['calendario'], label: 'Calendario', icon: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 2v4M16 2v4' },
    { path: '/compra', modules: ['compra'], label: 'Compra', icon: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM18 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0z' },
    { path: '/gastos', modules: ['gastos'], label: 'Gastos', icon: 'M3 7a2 2 0 0 1 2-2h14v4M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01' },
    { path: '/recetas', modules: ['recetas'], label: 'Recetas', icon: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16M19 19v2H6M9 7h6' },
    { path: '/inventario', modules: ['inventario'], label: 'Inventario', icon: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8' },
    { path: '/mantenimiento', modules: ['mantenimiento'], label: 'Mantenimiento', icon: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z' },
  ];

  protected readonly nav = computed(() =>
    this.modules
      .filter((m) => m.modules.some((k) => this.session.uses(k)))
      // Sin tareas, "Tareas" lleva directamente a las notas o a las ideas.
      .map((m) => (m.path === '/tareas' && !this.session.uses('tareas') ? { ...m, path: this.session.uses('notas') ? '/tareas/notas' : '/tareas/ideas' } : m)),
  );

  /** Huecos de la barra del móvil antes del botón "Más" (si no caben todas). */
  protected readonly mobileSlots = 4;
  /** Hasta cinco caben en la barra; con más, las demás van al menú "Más". */
  protected readonly hasMore = computed(() => this.nav().length > this.mobileSlots + 1);
  protected readonly moreOpen = signal(false);
  private readonly url = signal(this.router.url);
  /** La página actual está en el menú "Más" (para marcar el botón). */
  protected readonly inMore = computed(() =>
    this.hasMore() && this.nav().slice(this.mobileSlots).some((m) => this.url().startsWith(m.path)),
  );

  constructor() {
    this.notifications.start();
    // Al navegar se cierra el menú "Más" y se apunta la página para marcar el botón.
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.url.set(e.urlAfterRedirects);
        this.moreOpen.set(false);
      }
    });
    // Si se cambia a una casa que no usa la sección en la que se está (o se oculta), a la primera que sí.
    effect(() => {
      if (!this.session.household()) return;
      const current = moduleForPath(this.router.url);
      if (current && !this.session.uses(current)) this.router.navigateByUrl(this.session.home());
    });
  }

  protected async logout() {
    this.notifications.stop();
    await this.session.logout();
    this.router.navigate(['/entrar']);
  }
}
